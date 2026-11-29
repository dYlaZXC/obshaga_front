/**
 * Sign-in rules shared by the browser client (src/lib/live/django.ts): what
 * a valid form is, what the app keeps from Django's user, and the messages.
 */
import type { SessionUser } from "@/lib/auth-types";

export const MESSAGES = {
  badCredentials: "Неверный email или пароль",
  pending: "Учётная запись ещё не активирована. Обратитесь к администратору",
  invalid: "Введите email и пароль",
  unavailable: "Сервер входа недоступен. Попробуйте позже",
  tooMany: "Слишком много попыток. Попробуйте позже",
} as const;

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
 * Django's login failure → a message for the form. Unknown user and wrong
 * password read the same on the screen.
 */
export function loginFailure(status: number, body: unknown): string {
  const code = typeof body === "object" && body !== null ? (body as Record<string, unknown>).error : undefined;
  if (status === 403 && code === "pending_activation") return MESSAGES.pending;
  if (status === 429) return MESSAGES.tooMany;
  if (status === 401 || status === 404 || status === 400) return MESSAGES.badCredentials;
  return MESSAGES.unavailable;
}
