import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MESSAGES } from "@/lib/auth";
import { apiBase, authFetch, currentUser, forgetTokens, signInWithPassword, signOutEverywhere } from "./django";
import { DJANGO_LOGIN, json, stubLocalStorage } from "./test-env";

let store: Map<string, string>;
let fetchMock: ReturnType<typeof vi.fn>;
const API = apiBase();

beforeEach(() => {
  store = stubLocalStorage();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  forgetTokens();
});
afterEach(() => vi.unstubAllGlobals());

const header = (call: unknown[], name: string) => new Headers((call[1] as RequestInit).headers).get(name);

describe("signInWithPassword", () => {
  it("signs in with Django directly and keeps the refresh token", async () => {
    fetchMock.mockResolvedValueOnce(json(DJANGO_LOGIN));
    expect(await signInWithPassword(" Owner@Example.com ", "pw")).toEqual({ ok: true, user: { id: 7, email: "owner@example.com", name: "Айгерим Сатпаева" } });
    expect(fetchMock.mock.calls[0][0]).toBe(`${API}/api/v1/common/auth/login/`);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ email: "owner@example.com", password: "pw" });
    expect(store.get("dorm.refresh")).toBe("refresh-1");
  });

  it("reads an unknown email like a wrong password, and says when Django is unreachable", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: "user_not_found" }, 404));
    expect(await signInWithPassword("a@b.kz", "x")).toEqual({ ok: false, error: MESSAGES.badCredentials });
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await signInWithPassword("a@b.kz", "x")).toEqual({ ok: false, error: MESSAGES.unavailable });
    expect(await signInWithPassword("not-an-email", "x")).toEqual({ ok: false, error: MESSAGES.invalid });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("authFetch", () => {
  it("sends the access token and renews it once when it has expired", async () => {
    fetchMock.mockResolvedValueOnce(json(DJANGO_LOGIN));
    await signInWithPassword("owner@example.com", "pw");
    fetchMock.mockResolvedValueOnce(json({ detail: "expired" }, 401));
    fetchMock.mockResolvedValueOnce(json({ access: "access-2" }));
    fetchMock.mockResolvedValueOnce(json({ ok: 1 }));

    const r = await authFetch("/api/v1/dorms/snapshot/");
    expect(r?.status).toBe(200);
    const calls = fetchMock.mock.calls;
    expect(header(calls[1], "Authorization")).toBe("Bearer access-1");
    expect(calls[2][0]).toBe(`${API}/api/v1/common/auth/token/refresh/`);
    expect(header(calls[3], "Authorization")).toBe("Bearer access-2");
  });

  it("after a reload: renews from the stored refresh token, one request for parallel calls", async () => {
    store.set("dorm.refresh", "refresh-1");
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/token/refresh/") ? json({ access: "access-9" }) : json({ ok: 1 }));
    await Promise.all([authFetch("/a/"), authFetch("/b/")]);
    expect(fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/token/refresh/"))).toHaveLength(1);
  });

  it("ends the session when Django refuses the refresh token, keeps it when Django is unreachable", async () => {
    store.set("dorm.refresh", "refresh-1");
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    expect(await authFetch("/a/")).toBeNull();
    expect(store.get("dorm.refresh")).toBe("refresh-1");

    fetchMock.mockResolvedValueOnce(json({ detail: "Token is invalid" }, 401));
    expect((await authFetch("/a/"))?.status).toBe(401);
    expect(store.has("dorm.refresh")).toBe(false);
  });
});

describe("currentUser / signOutEverywhere", () => {
  it("asks nothing without a session, forgets the tokens on sign-out", async () => {
    expect(await currentUser()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(json(DJANGO_LOGIN));
    await signInWithPassword("owner@example.com", "pw");
    fetchMock.mockResolvedValueOnce(json(DJANGO_LOGIN.user));
    expect(await currentUser()).toMatchObject({ email: "owner@example.com" });

    fetchMock.mockResolvedValueOnce(json({ message: "ok" }));
    await signOutEverywhere();
    expect(store.has("dorm.refresh")).toBe(false);
    expect(await currentUser()).toBeNull();
  });
});
