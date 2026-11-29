/**
 * Sign-in through the Django backend (experimental_admin_back, app `common`).
 * The browser never sees the JWTs: Next route handlers keep them in httpOnly
 * cookies and talk to Django server-to-server. Server code only — imported by
 * src/app/api/auth/* route handlers.
 */
import type { NextRequest, NextResponse } from "next/server";
import type { SessionUser } from "@/lib/auth-types";

export const ACCESS_COOKIE = "dorm_access";
export const REFRESH_COOKIE = "dorm_refresh";
/** Match SIMPLE_JWT lifetimes in mchs_back/settings.py. */
const ACCESS_MAX_AGE = 15 * 60;
const REFRESH_MAX_AGE = 7 * 24 * 60 * 60;
const TIMEOUT_MS = 8_000;

export type { SessionUser };

export const MESSAGES = {
  badCredentials: "Неверный email или пароль",
  pending: "Учётная запись ещё не активирована. Обратитесь к администратору",
  invalid: "Введите email и пароль",
  unavailable: "Сервер входа недоступен. Попробуйте позже",
  tooMany: "Слишком много попыток. Попробуйте позже",
  foreign: "Запрос с другого сайта отклонён",
} as const;

export function djangoBase(): string {
  const base = process.env.DJANGO_API_URL;
  if (base) return base;
  if (process.env.NODE_ENV === "production") throw new Error("DJANGO_API_URL is not set");
  return "http://127.0.0.1:8000";
}

/** fetch to Django with a timeout; null when it cannot be reached. */
export async function callDjango(path: string, init: RequestInit = {}): Promise<Response | null> {
  try {
    return await fetch(new URL(path, djangoBase()), {
      ...init,
      headers: { "Content-Type": "application/json", Accept: "application/json", ...init.headers },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    return null;
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validates the sign-in form; null when it is not worth sending. */
export function readCredentials(body: unknown): { email: string; password: string } | null {
  if (typeof body !== "object" || body === null) return null;
  const { email, password } = body as Record<string, unknown>;
  if (typeof email !== "string" || typeof password !== "string") return null;
  const clean = email.trim().toLowerCase();
  if (!EMAIL_RE.test(clean) || clean.length > 254 || password.length === 0 || password.length > 256) return null;
  return { email: clean, password };
}

/** Django's user → what the app needs; null when the shape is unexpected. */
export function toSessionUser(u: unknown): SessionUser | null {
  if (typeof u !== "object" || u === null) return null;
  const r = u as Record<string, unknown>;
  if (typeof r.id !== "number" || typeof r.email !== "string") return null;
  const name = [r.first_name, r.last_name].filter((x): x is string => typeof x === "string" && x.trim() !== "").join(" ");
  return { id: r.id, email: r.email, name: name || r.email };
}

/**
 * Django's login failure → a status and message for the form. Unknown user
 * and wrong password read the same, so the form cannot be used to find out
 * which emails exist.
 */
export function loginFailure(status: number, body: unknown): { status: number; message: string } {
  const code = typeof body === "object" && body !== null ? (body as Record<string, unknown>).error : undefined;
  if (status === 403 && code === "pending_activation") return { status: 403, message: MESSAGES.pending };
  if (status === 401 || status === 404 || status === 400) return { status: 401, message: MESSAGES.badCredentials };
  return { status: 502, message: MESSAGES.unavailable };
}

const cookieBase = () => ({ httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" });

export function setTokens(res: NextResponse, tokens: { access: string; refresh?: string }): void {
  res.cookies.set(ACCESS_COOKIE, tokens.access, { ...cookieBase(), maxAge: ACCESS_MAX_AGE });
  if (tokens.refresh) res.cookies.set(REFRESH_COOKIE, tokens.refresh, { ...cookieBase(), maxAge: REFRESH_MAX_AGE });
}

export function clearTokens(res: NextResponse): void {
  res.cookies.set(ACCESS_COOKIE, "", { ...cookieBase(), maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, "", { ...cookieBase(), maxAge: 0 });
}

/**
 * A state-changing request must come from this site. SameSite=Lax already
 * keeps the cookies off cross-site POSTs; this also refuses the request.
 */
export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // same-origin fetches from older browsers, server-to-server
  try {
    return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}

export function clientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

/** A new access token from the refresh token; null when it is no longer valid. */
export async function refreshAccess(refresh: string): Promise<string | null> {
  const r = await callDjango("/api/v1/common/auth/token/refresh/", { method: "POST", body: JSON.stringify({ refresh }) });
  if (!r?.ok) return null;
  const data: unknown = await r.json().catch(() => null);
  const access = typeof data === "object" && data !== null ? (data as Record<string, unknown>).access : undefined;
  return typeof access === "string" ? access : null;
}
