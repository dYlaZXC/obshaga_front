import { NextResponse, type NextRequest } from "next/server";
import { clearTokens, isSameOrigin, MESSAGES } from "@/lib/server/auth";

/** POST /api/auth/logout — forgets the tokens. */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: MESSAGES.foreign }, { status: 403 });
  const res = new NextResponse(null, { status: 204 });
  clearTokens(res);
  return res;
}
