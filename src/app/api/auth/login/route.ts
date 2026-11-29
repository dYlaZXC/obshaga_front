import { NextResponse, type NextRequest } from "next/server";
import { callDjango, clientIp, isSameOrigin, loginFailure, MESSAGES, readCredentials, setTokens, toSessionUser } from "@/lib/server/auth";
import { createLimiter } from "@/lib/server/rate-limit";

const WINDOW_MS = 15 * 60_000;
/** Against password guessing: per address, and per account from anywhere. */
const byIp = createLimiter({ limit: 20, windowMs: WINDOW_MS });
const byEmail = createLimiter({ limit: 8, windowMs: WINDOW_MS });

const fail = (status: number, error: string, retryAfter = 0) =>
  NextResponse.json({ error }, { status, headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined });

/** POST /api/auth/login — { email, password } → { user }, tokens in httpOnly cookies. */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail(403, MESSAGES.foreign);
  const ip = clientIp(req);
  if (!byIp.hit(ip)) return fail(429, MESSAGES.tooMany, byIp.retryAfter(ip));

  const creds = readCredentials(await req.json().catch(() => null));
  if (!creds) return fail(400, MESSAGES.invalid);
  if (!byEmail.hit(creds.email)) return fail(429, MESSAGES.tooMany, byEmail.retryAfter(creds.email));

  const r = await callDjango("/api/v1/common/auth/login/", { method: "POST", body: JSON.stringify(creds) });
  if (!r) return fail(503, MESSAGES.unavailable);
  const data: unknown = await r.json().catch(() => null);
  if (!r.ok) {
    const f = loginFailure(r.status, data);
    return fail(f.status, f.message);
  }

  const d = (data ?? {}) as Record<string, unknown>;
  const user = toSessionUser(d.user);
  if (!user || typeof d.access !== "string" || typeof d.refresh !== "string") return fail(502, MESSAGES.unavailable);
  byEmail.reset(creds.email);
  const res = NextResponse.json({ user });
  setTokens(res, { access: d.access, refresh: d.refresh });
  return res;
}
