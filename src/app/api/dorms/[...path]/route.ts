import { NextResponse, type NextRequest } from "next/server";
import { clearTokens, isSameOrigin, MESSAGES, setTokens } from "@/lib/server/auth";
import { callAsUser, dormsPath } from "@/lib/server/django-session";

/** Board actions are small; a bulk "remind everybody" stays well under this. */
const MAX_BODY = 512 * 1024;
const SESSION_ENDED = "Сессия закончилась — войдите снова";

type Params = { params: Promise<{ path: string[] }> };

async function forward(req: NextRequest, { params }: Params, method: "GET" | "POST") {
  const path = dormsPath((await params).path);
  if (!path) return NextResponse.json({ error: "Не найдено" }, { status: 404 });

  let body: string | undefined;
  if (method === "POST") {
    if (!isSameOrigin(req)) return NextResponse.json({ error: MESSAGES.foreign }, { status: 403 });
    body = await req.text();
    if (body.length > MAX_BODY) return NextResponse.json({ error: "Слишком большой запрос" }, { status: 413 });
  }

  const call = await callAsUser(req, path, { method, body });
  if (call.kind === "signed-out") {
    const res = NextResponse.json({ error: SESSION_ENDED }, { status: 401 });
    clearTokens(res);
    return res;
  }
  if (call.kind === "unreachable" || call.response.status >= 500) {
    return NextResponse.json({ error: "Сервер недоступен. Попробуйте ещё раз" }, { status: 502 });
  }
  const data: unknown = await call.response.json().catch(() => null);
  const res = NextResponse.json(data ?? { error: "Неверный ответ сервера" }, { status: data === null ? 502 : call.response.status });
  if (call.renewed) setTokens(res, { access: call.renewed });
  return res;
}

/** GET /api/dorms/snapshot — the signed-in user's dorm data from Django. */
export const GET = (req: NextRequest, ctx: Params) => forward(req, ctx, "GET");
/** POST /api/dorms/{actions/<name>,organizations,properties} — changes, as the signed-in user. */
export const POST = (req: NextRequest, ctx: Params) => forward(req, ctx, "POST");
