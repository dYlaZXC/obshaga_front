import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/auth/me/route";
import { ACCESS_COOKIE, loginFailure, MESSAGES, readCredentials, REFRESH_COOKIE, toSessionUser } from "./auth";
import { createLimiter } from "./rate-limit";

const DJANGO_USER = { id: 7, email: "owner@example.com", first_name: "Айгерим", last_name: "Сатпаева", role: "employee" };

/** Fake Django: answers by path. */
function django(routes: Record<string, (init: RequestInit) => Response>) {
  return vi.fn(async (url: URL | string, init: RequestInit = {}) => {
    const path = new URL(String(url)).pathname;
    const handler = routes[path];
    return handler ? handler(init) : new Response("not found", { status: 404 });
  });
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let ipSeq = 0;
function req(path: string, init: { method?: string; body?: unknown; cookies?: Record<string, string>; origin?: string } = {}) {
  const headers = new Headers({ host: "localhost:3000", "x-forwarded-for": `10.0.0.${(ipSeq += 1)}` });
  if (init.origin) headers.set("origin", init.origin);
  if (init.cookies) headers.set("cookie", Object.entries(init.cookies).map(([k, v]) => `${k}=${v}`).join("; "));
  return new NextRequest(`http://localhost:3000${path}`, {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}
const setCookie = (res: Response, name: string) => res.headers.getSetCookie().find((c) => c.startsWith(`${name}=`)) ?? "";

beforeEach(() => vi.stubEnv("DJANGO_API_URL", "http://django.test"));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("readCredentials", () => {
  it("normalises the email and rejects what is not worth sending", () => {
    expect(readCredentials({ email: " Owner@Example.com ", password: "x" })).toEqual({ email: "owner@example.com", password: "x" });
    expect(readCredentials({ email: "nope", password: "x" })).toBeNull();
    expect(readCredentials({ email: "a@b.kz", password: "" })).toBeNull();
    expect(readCredentials("text")).toBeNull();
  });
});

describe("toSessionUser / loginFailure", () => {
  it("keeps what the app needs from Django's user", () => {
    expect(toSessionUser(DJANGO_USER)).toEqual({ id: 7, email: "owner@example.com", name: "Айгерим Сатпаева" });
    expect(toSessionUser({ id: 1, email: "a@b.kz" })?.name).toBe("a@b.kz");
    expect(toSessionUser({ email: "a@b.kz" })).toBeNull();
  });

  it("does not tell an unknown email from a wrong password", () => {
    expect(loginFailure(404, { error: "user_not_found" })).toEqual({ status: 401, message: MESSAGES.badCredentials });
    expect(loginFailure(401, { error: "Неверный email или пароль." })).toEqual({ status: 401, message: MESSAGES.badCredentials });
    expect(loginFailure(403, { error: "pending_activation" }).message).toBe(MESSAGES.pending);
    expect(loginFailure(500, null).status).toBe(502);
  });
});

describe("POST /api/auth/login", () => {
  it("signs in and keeps the tokens in httpOnly cookies, out of the body", async () => {
    vi.stubGlobal("fetch", django({ "/api/v1/common/auth/login/": () => json({ user: DJANGO_USER, access: "A1", refresh: "R1" }) }));
    const res = await login(req("/api/auth/login", { method: "POST", body: { email: "owner@example.com", password: "secret" } }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ user: { id: 7, email: "owner@example.com", name: "Айгерим Сатпаева" } });
    expect(JSON.stringify(body)).not.toContain("A1");
    expect(setCookie(res, ACCESS_COOKIE)).toMatch(/^dorm_access=A1;.*HttpOnly/i);
    expect(setCookie(res, ACCESS_COOKIE)).toMatch(/SameSite=lax/i);
    expect(setCookie(res, REFRESH_COOKIE)).toMatch(/^dorm_refresh=R1;/);
  });

  it("answers the same for an unknown email and a wrong password", async () => {
    vi.stubGlobal("fetch", django({ "/api/v1/common/auth/login/": () => json({ error: "user_not_found" }, 404) }));
    const res = await login(req("/api/auth/login", { method: "POST", body: { email: "ghost@example.com", password: "x" } }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: MESSAGES.badCredentials });
  });

  it("says so when Django cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));
    const res = await login(req("/api/auth/login", { method: "POST", body: { email: "owner@example.com", password: "x" } }));
    expect(res.status).toBe(503);
  });

  it("refuses a request from another site and a malformed form without calling Django", async () => {
    const fetch = django({});
    vi.stubGlobal("fetch", fetch);
    expect((await login(req("/api/auth/login", { method: "POST", origin: "https://evil.example", body: { email: "a@b.kz", password: "x" } }))).status).toBe(403);
    expect((await login(req("/api/auth/login", { method: "POST", body: { email: "a@b", password: "x" } }))).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("stops guessing one account's password after a few tries", async () => {
    vi.stubGlobal("fetch", django({ "/api/v1/common/auth/login/": () => json({ error: "bad" }, 401) }));
    const body = { email: "victim@example.com", password: "guess" };
    const statuses = [];
    for (let i = 0; i < 9; i += 1) statuses.push((await login(req("/api/auth/login", { method: "POST", body }))).status);
    expect(statuses.slice(0, 8).every((s) => s === 401)).toBe(true);
    expect(statuses[8]).toBe(429);
  });
});

describe("GET /api/auth/me", () => {
  it("is 401 without cookies", async () => {
    vi.stubGlobal("fetch", django({}));
    expect((await me(req("/api/auth/me"))).status).toBe(401);
  });

  it("returns the user for a valid access token", async () => {
    const fetch = django({ "/api/v1/common/auth/me/": (init) => (new Headers(init.headers).get("authorization") === "Bearer A1" ? json(DJANGO_USER) : json({}, 401)) });
    vi.stubGlobal("fetch", fetch);
    const res = await me(req("/api/auth/me", { cookies: { [ACCESS_COOKIE]: "A1", [REFRESH_COOKIE]: "R1" } }));
    expect(res.status).toBe(200);
    expect((await res.json()).user.email).toBe("owner@example.com");
  });

  it("renews an expired access token from the refresh cookie", async () => {
    vi.stubGlobal("fetch", django({
      "/api/v1/common/auth/me/": (init) => (new Headers(init.headers).get("authorization") === "Bearer A2" ? json(DJANGO_USER) : json({}, 401)),
      "/api/v1/common/auth/token/refresh/": () => json({ access: "A2" }),
    }));
    const res = await me(req("/api/auth/me", { cookies: { [ACCESS_COOKIE]: "OLD", [REFRESH_COOKIE]: "R1" } }));
    expect(res.status).toBe(200);
    expect(setCookie(res, ACCESS_COOKIE)).toMatch(/^dorm_access=A2;/);
  });

  it("signs out when the refresh token is no longer valid", async () => {
    vi.stubGlobal("fetch", django({
      "/api/v1/common/auth/me/": () => json({}, 401),
      "/api/v1/common/auth/token/refresh/": () => json({ error: "expired" }, 401),
    }));
    const res = await me(req("/api/auth/me", { cookies: { [ACCESS_COOKIE]: "OLD", [REFRESH_COOKIE]: "R0" } }));
    expect(res.status).toBe(401);
    expect(setCookie(res, ACCESS_COOKIE)).toMatch(/Max-Age=0/);
  });
});

describe("POST /api/auth/logout", () => {
  it("clears both cookies", async () => {
    const res = await logout(req("/api/auth/logout", { method: "POST" }));
    expect(res.status).toBe(204);
    expect(setCookie(res, ACCESS_COOKIE)).toMatch(/Max-Age=0/);
    expect(setCookie(res, REFRESH_COOKIE)).toMatch(/Max-Age=0/);
  });
});

describe("createLimiter", () => {
  it("allows `limit` hits per window, then tells when to retry", () => {
    const l = createLimiter({ limit: 2, windowMs: 60_000 });
    expect([l.hit("k", 0), l.hit("k", 1), l.hit("k", 2)]).toEqual([true, true, false]);
    expect(l.retryAfter("k", 30_000)).toBe(30);
    expect(l.hit("k", 60_000)).toBe(true);
    l.reset("k");
    expect(l.retryAfter("k", 60_001)).toBe(0);
  });
});
