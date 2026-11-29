import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, callDjango, clearTokens, MESSAGES, REFRESH_COOKIE, refreshAccess, setTokens, toSessionUser } from "@/lib/server/auth";

const me = (access: string) => callDjango("/api/v1/common/auth/me/", { headers: { Authorization: `Bearer ${access}` } });

function signedOut() {
  const res = NextResponse.json({ user: null }, { status: 401 });
  clearTokens(res);
  return res;
}

/**
 * GET /api/auth/me — the signed-in user, or 401. An expired access token is
 * renewed from the refresh cookie on the way.
 */
export async function GET(req: NextRequest) {
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  let access: string | null = req.cookies.get(ACCESS_COOKIE)?.value ?? null;
  let renewed: string | null = null;

  if (!access && refresh) access = renewed = await refreshAccess(refresh);
  if (!access) return signedOut();

  let r = await me(access);
  if (r?.status === 401 && refresh && !renewed) {
    renewed = await refreshAccess(refresh);
    if (!renewed) return signedOut();
    r = await me(renewed);
  }
  if (!r) return NextResponse.json({ error: MESSAGES.unavailable }, { status: 503 });
  if (r.status === 401) return signedOut();
  if (!r.ok) return NextResponse.json({ error: MESSAGES.unavailable }, { status: 502 });

  const user = toSessionUser(await r.json().catch(() => null));
  if (!user) return NextResponse.json({ error: MESSAGES.unavailable }, { status: 502 });
  const res = NextResponse.json({ user });
  if (renewed) setTokens(res, { access: renewed });
  return res;
}
