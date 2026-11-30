import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiBase, forgetTokens, signInWithPassword } from "@/lib/live/django";
import { DJANGO_LOGIN, stubLocalStorage } from "@/lib/live/test-env";
import { useDorm, withAllCollections } from "./dorm-store";
import { useSession } from "./session-store";
import { useToasts } from "./toast-store";

beforeEach(() => {
  // demo mode: the tests below run on seeded local data
  useDorm.setState({ data: null, role: "owner", unlockedUntil: Date.now() + 60_000 });
  useDorm.getState().ensureData();
});

describe("dorm store (demo)", () => {
  it("seeds demo data once and keeps it", () => {
    const first = useDorm.getState().data;
    useDorm.getState().ensureData();
    expect(first?.beds.length).toBeGreaterThan(1000);
    expect(useDorm.getState().data).toBe(first);
  });

  it("reseeds a blob with the wrong shape", () => {
    useDorm.setState({ data: { version: 1 } as never });
    useDorm.getState().ensureData();
    expect(Array.isArray(useDorm.getState().data?.stays)).toBe(true);
  });

  it("turns domain errors into a result instead of throwing", async () => {
    const res = await useDorm.getState().acceptPayment({ stayId: "missing", amount: 1, method: "cash", note: null });
    expect(res).toEqual({ ok: false, error: "Проживание не найдено" });
  });

  it("applies a successful action immutably", async () => {
    const before = useDorm.getState().data!;
    const stay = before.stays.find((s) => !s.endedAt)!;
    expect(await useDorm.getState().acceptPayment({ stayId: stay.id, amount: 1000, method: "kaspi", note: null })).toEqual({ ok: true });
    const after = useDorm.getState().data!;
    expect(after).not.toBe(before);
    expect(after.payments.length).toBe(before.payments.length + 1);
  });

  it("sends many messages in one write", async () => {
    const ids = useDorm.getState().data!.residents.slice(0, 3).map((r) => r.id);
    expect(await useDorm.getState().sendMessages(ids.map((residentId) => ({ residentId, text: "Привет" })))).toEqual({ ok: true });
    const chats = useDorm.getState().data!.chats.filter((c) => ids.includes(c.residentId));
    expect(chats.every((c) => c.messages.at(-1)?.text === "Привет")).toBe(true);
  });

  it("locks and unlocks, switches role, resets data", () => {
    const s = useDorm.getState();
    s.unlock(1000);
    expect(useDorm.getState().unlockedUntil).toBeGreaterThan(Date.now());
    s.lock();
    expect(useDorm.getState().unlockedUntil).toBe(0);
    s.unlock(1000);
    s.setRole("admin");
    expect(useDorm.getState().role).toBe("admin");
    const old = useDorm.getState().data;
    s.reset();
    expect(useDorm.getState().data).not.toBe(old);
  });

  it("reports when data is not loaded yet", async () => {
    useDorm.setState({ data: null });
    expect(await useDorm.getState().cancelBooking("x")).toEqual({ ok: false, error: "Данные ещё загружаются" });
  });
});

describe("dorm store (signed in)", () => {
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    stubLocalStorage();
    fetchMock.mockResolvedValueOnce(json(200, DJANGO_LOGIN));
    await signInWithPassword("owner@example.com", "pw");
    fetchMock.mockClear();
    const demo = useDorm.getState().data!;
    useDorm.setState({ unlockedUntil: 0, role: "admin" });
    useDorm.getState().dropLive();
    fetchMock.mockResolvedValueOnce(json(200, { today: "2026-11-29", user: { name: "А" }, organization: { id: 1, name: "ТОО" }, role: "owner", data: demo }));
    await useDorm.getState().loadLive();
  });
  afterEach(() => {
    forgetTokens();
    vi.unstubAllGlobals();
  });

  it("loads the snapshot and takes the role from the server", () => {
    const s = useDorm.getState();
    expect(s.live.status).toBe("ready");
    expect(s.live.organization?.name).toBe("ТОО");
    expect(s.role).toBe("owner");
    expect(fetchMock).toHaveBeenCalledWith(`${apiBase()}/api/v1/dorms/snapshot/`, expect.objectContaining({ method: "GET" }));
  });

  it("refuses locally without calling the server when a rule fails", async () => {
    const res = await useDorm.getState().acceptPayment({ stayId: "missing", amount: 1, method: "cash", note: null });
    expect(res).toEqual({ ok: false, error: "Проживание не найдено" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sends the action and applies the server's patch", async () => {
    const stay = useDorm.getState().live.data!.stays.find((s) => !s.endedAt)!;
    const payment = { id: "srv-1", stayId: stay.id, residentId: stay.residentId, amount: 1000, method: "kaspi", kind: "payment", date: "2026-11-29", note: null };
    fetchMock.mockResolvedValueOnce(json(200, { upsert: { payments: [payment] }, remove: {} }));
    const demoBefore = useDorm.getState().data;

    expect(await useDorm.getState().acceptPayment({ stayId: stay.id, amount: 1000, method: "kaspi", note: null })).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe(`${apiBase()}/api/v1/dorms/actions/acceptPayment/`);
    expect(JSON.parse(init.body)).toEqual({ stayId: stay.id, amount: 1000, method: "kaspi", note: null });
    expect(useDorm.getState().live.data!.payments.at(-1)).toEqual(payment);
    expect(useDorm.getState().data).toBe(demoBefore);
  });

  it("shows the server's refusal and signs out when the session has ended", async () => {
    const stay = useDorm.getState().live.data!.stays.find((s) => !s.endedAt)!;
    fetchMock.mockResolvedValueOnce(json(400, { error: "Место занято: Касымов Р., без срока" }));
    expect(await useDorm.getState().extendStay({ stayId: stay.id, checkOut: null })).toEqual({ ok: false, error: "Место занято: Касымов Р., без срока" });

    useSession.setState({ status: "signed-in", user: { id: 1, email: "a@b.kz", name: "А" } });
    // the access token is refused, and so is the refresh token: the session is over
    fetchMock.mockResolvedValueOnce(json(401, { detail: "Given token not valid" }));
    fetchMock.mockResolvedValueOnce(json(401, { detail: "Token is invalid or expired" }));
    expect(await useDorm.getState().cancelBooking(useDorm.getState().live.data!.bookings[0].id)).toEqual({ ok: false, error: "Сессия закончилась — войдите снова" });
    expect(useSession.getState().status).toBe("signed-out");
  });

  it("keeps the screen on a failed background refresh, shows an error on a failed first load", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    await useDorm.getState().loadLive({ quiet: true });
    expect(useDorm.getState().live.status).toBe("ready");

    useDorm.getState().dropLive();
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    await useDorm.getState().loadLive();
    expect(useDorm.getState().live).toMatchObject({ status: "error", error: expect.stringContaining("Нет связи") });
  });

  it("creates a property on the server and reloads", async () => {
    fetchMock.mockResolvedValueOnce(json(201, { id: 42 }));
    fetchMock.mockResolvedValueOnce(json(200, { today: "2026-11-29", user: { name: "А" }, organization: { id: 1, name: "ТОО" }, role: "owner", data: useDorm.getState().live.data }));
    const input = {
      name: "Дом", city: "Алматы", prices: { 2: 50000 },
      buildings: [{ name: "Корпус 1", address: "ул. Абая, 1", floors: 5, firstFloor: 2, entrances: 1, aptsPerFloor: 2, rooms: [2], gender: "by-floor" as const }],
    };
    expect(await useDorm.getState().addProperty(input)).toEqual({ ok: true, propertyId: "42" });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).buildings[0]).toMatchObject({ first_floor: 2, apts_per_floor: 2, gender: "by-floor" });
  });
});

describe("adding buildings", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("signed in: checks locally, posts to the property, then reloads", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    stubLocalStorage();
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(DJANGO_LOGIN)));
    await signInWithPassword("owner@example.com", "pw");
    fetchMock.mockClear();
    const demo = useDorm.getState().data!;
    const snapshot = { today: "2026-11-29", user: { name: "А" }, organization: { id: 1, name: "ТОО" }, role: "owner", data: demo };
    useDorm.setState({ unlockedUntil: 0 });
    useDorm.getState().dropLive();
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(snapshot)));
    await useDorm.getState().loadLive();

    const propertyId = demo.properties[0].id;
    const building = { name: "Корпус 9", address: "ул. Абая, 9", floors: 3, firstFloor: 2, entrances: 1, aptsPerFloor: 1, rooms: [2], gender: "m" as const };
    const taken = await useDorm.getState().addBuildings({ propertyId, buildings: [{ ...building, name: "Корпус 1" }], prices: { 2: 1 } });
    expect(taken).toEqual({ ok: false, error: expect.stringContaining("уже есть") });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ buildings: [{ id: 9 }] }), { status: 201 }));
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(snapshot)));
    expect(await useDorm.getState().addBuildings({ propertyId, buildings: [building], prices: { 2: 50000 } })).toEqual({ ok: true });
    expect(fetchMock.mock.calls[1][0]).toBe(`${apiBase()}/api/v1/dorms/properties/${propertyId}/buildings/`);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ buildings: [expect.objectContaining({ name: "Корпус 9", first_floor: 2 })], prices: { 2: 50000 } });
  });
});

describe("toasts", () => {
  it("keeps at most three and dismisses by id", () => {
    const t = useToasts.getState();
    ["a", "b", "c", "d"].forEach((x) => t.push(x));
    const list = useToasts.getState().toasts;
    expect(list.map((x) => x.text)).toEqual(["b", "c", "d"]);
    t.dismiss(list[0].id);
    expect(useToasts.getState().toasts).toHaveLength(2);
  });
});

describe("withAllCollections", () => {
  it("fills lists an older backend does not send yet", () => {
    const old = { ...useDorm.getState().data! } as Record<string, unknown>;
    delete old.inventory;
    const fixed = withAllCollections(old as never);
    expect(fixed.inventory).toEqual([]);
    expect(withAllCollections(fixed)).toBe(fixed);
  });
});
