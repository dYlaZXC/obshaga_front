/**
 * Calls Django as the signed-in user: the access token comes from the
 * httpOnly cookie and is renewed from the refresh cookie when it has expired.
 * Server code only — used by the /api/dorms/* proxy.
 */
import type { NextRequest } from "next/server";
import { ACCESS_COOKIE, callDjango, REFRESH_COOKIE, refreshAccess } from "./auth";

export type UserCall =
  | { kind: "signed-out" }
  | { kind: "unreachable" }
  | { kind: "ok"; response: Response; renewed: string | null };

export async function callAsUser(req: NextRequest, path: string, init: RequestInit = {}): Promise<UserCall> {
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  let access: string | null = req.cookies.get(ACCESS_COOKIE)?.value ?? null;
  let renewed: string | null = null;

  if (!access && refresh) access = renewed = await refreshAccess(refresh);
  if (!access) return { kind: "signed-out" };

  const send = (token: string) => callDjango(path, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
  let response = await send(access);
  if (response?.status === 401 && refresh && !renewed) {
    renewed = await refreshAccess(refresh);
    if (!renewed) return { kind: "signed-out" };
    response = await send(renewed);
  }
  if (!response) return { kind: "unreachable" };
  if (response.status === 401) return { kind: "signed-out" };
  return { kind: "ok", response, renewed };
}

/** Only these Django endpoints are reachable through the proxy. */
const ROUTES: RegExp[] = [/^snapshot$/, /^organizations$/, /^properties$/, /^properties\/\d{1,10}\/buildings$/, /^actions\/[a-zA-Z]{1,40}$/];

/** ["actions", "checkIn"] → "/api/v1/dorms/actions/checkIn/", or null when not allowed. */
export function dormsPath(segments: readonly string[]): string | null {
  const joined = segments.join("/");
  if (!ROUTES.some((r) => r.test(joined))) return null;
  return `/api/v1/dorms/${joined}/`;
}
