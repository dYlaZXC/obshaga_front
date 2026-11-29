/**
 * The browser talks to Django directly (experimental_admin_back): sign-in,
 * the session and the dorms API. Django's JWTs stay in this tab's memory
 * (access, 15 min) and localStorage (refresh, 7 days); an expired access
 * token is renewed once, transparently, and the request is repeated.
 *
 * Django must allow this site's origin (CORS_ALLOWED_ORIGINS in
 * mchs_back/settings.py).
 */
import type { SessionUser } from "@/lib/auth-types";
import { loginFailure, MESSAGES, readCredentials, toSessionUser } from "@/lib/auth";

const PROD_API = "https://exp-admin.smartalmaty.kz";
const DEV_API = "http://127.0.0.1:8000";
const REFRESH_KEY = "dorm.refresh";
const TIMEOUT_MS = 15_000;

/** Django's address: NEXT_PUBLIC_DJANGO_API_URL, else the production backend (or the local one in development). */
export function apiBase(): string {
  const configured = process.env.NEXT_PUBLIC_DJANGO_API_URL;
  if (configured) return configured.replace(/\/+$/, "");
  return process.env.NODE_ENV === "production" ? PROD_API : DEV_API;
}

let access: string | null = null;
let refreshing: Promise<boolean> | null = null;

const storage = {
  get: (): string | null => {
    try {
      return localStorage.getItem(REFRESH_KEY);
    } catch {
      return null;
    }
  },
  set: (v: string | null) => {
    try {
      if (v) localStorage.setItem(REFRESH_KEY, v);
      else localStorage.removeItem(REFRESH_KEY);
    } catch {
      /* private mode: the session lasts as long as the tab */
    }
  },
};

export function forgetTokens(): void {
  access = null;
  storage.set(null);
}

export const hasSession = (): boolean => Boolean(access || storage.get());

/** fetch with a timeout; null when Django cannot be reached. */
async function send(path: string, init: RequestInit = {}, token: string | null = null): Promise<Response | null> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  try {
    return await fetch(`${apiBase()}${path}`, { ...init, headers, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    return null;
  }
}

/** A new access token from the refresh token. Parallel callers share one request. */
function renew(): Promise<boolean> {
  refreshing ??= (async () => {
    const refresh = storage.get();
    if (!refresh) return false;
    const r = await send("/api/v1/common/auth/token/refresh/", { method: "POST", body: JSON.stringify({ refresh }) });
    const data = (await r?.json().catch(() => null)) as Record<string, unknown> | null;
    if (!r?.ok || typeof data?.access !== "string") {
      // only a definite "no" ends the session; a network blip keeps the refresh token
      if (r && (r.status === 401 || r.status === 400)) forgetTokens();
      return false;
    }
    access = data.access;
    if (typeof data.refresh === "string") storage.set(data.refresh);
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/**
 * A request as the signed-in user. null when Django cannot be reached; a 401
 * response means the session is over (the tokens are forgotten by then).
 */
export async function authFetch(path: string, init: RequestInit = {}): Promise<Response | null> {
  if (!access && storage.get()) await renew();
  // still a refresh token but no access: Django did not answer, the session may be fine
  if (!access) return storage.get() ? null : new Response(JSON.stringify({ error: "Сессия закончилась — войдите снова" }), { status: 401 });
  let r = await send(path, init, access);
  if (r?.status === 401 && (await renew())) r = await send(path, init, access);
  if (r?.status === 401) forgetTokens();
  return r;
}

export type SignIn = { ok: true; user: SessionUser } | { ok: false; error: string };

export async function signInWithPassword(email: string, password: string): Promise<SignIn> {
  const creds = readCredentials({ email, password });
  if (!creds) return { ok: false, error: MESSAGES.invalid };
  const r = await send("/api/v1/common/auth/login/", { method: "POST", body: JSON.stringify(creds) });
  if (!r) return { ok: false, error: MESSAGES.unavailable };
  const data = (await r.json().catch(() => null)) as Record<string, unknown> | null;
  if (!r.ok) return { ok: false, error: loginFailure(r.status, data) };
  const user = toSessionUser(data?.user);
  if (!user || typeof data?.access !== "string" || typeof data?.refresh !== "string") return { ok: false, error: MESSAGES.unavailable };
  access = data.access;
  storage.set(data.refresh);
  return { ok: true, user };
}

/** The signed-in user; null when there is no (longer a) session; "offline" when Django cannot be reached. */
export async function currentUser(): Promise<SessionUser | null | "offline"> {
  if (!hasSession()) return null;
  const r = await authFetch("/api/v1/common/auth/me/");
  if (!r) return "offline";
  if (!r.ok) return r.status === 401 ? null : "offline";
  return toSessionUser(await r.json().catch(() => null));
}

export async function signOutEverywhere(): Promise<void> {
  if (access) await send("/api/v1/common/auth/logout/", { method: "POST", body: "{}" }, access);
  forgetTokens();
}

export interface AccessRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  /** Who they are: the dorm, the owner's name — for the system administrator. */
  message: string;
}

export const PASSWORD_MIN = 8;

/**
 * Asks for an account (common: POST /auth/request-access/). It starts inactive;
 * the system administrator gets a Telegram note and switches it on.
 */
export async function requestAccess(a: AccessRequest): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = a.email.trim().toLowerCase();
  if (!a.firstName.trim()) return { ok: false, error: "Укажите имя" };
  if (!readCredentials({ email, password: a.password })) return { ok: false, error: "Проверьте email" };
  if (a.password.length < PASSWORD_MIN) return { ok: false, error: `Пароль — не короче ${PASSWORD_MIN} символов` };
  const r = await send("/api/v1/common/auth/request-access/", {
    method: "POST",
    body: JSON.stringify({
      first_name: a.firstName.trim(), last_name: a.lastName.trim(), email, phone: a.phone.trim(),
      password: a.password, department: "Общага", message: a.message.trim(),
    }),
  });
  if (!r) return { ok: false, error: MESSAGES.unavailable };
  if (r.ok) return { ok: true };
  const data = (await r.json().catch(() => null)) as Record<string, unknown> | null;
  if (r.status === 400 && typeof data?.error === "string") return { ok: false, error: data.error };
  return { ok: false, error: MESSAGES.unavailable };
}
