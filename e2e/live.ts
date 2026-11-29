import type { Page, Route } from "@playwright/test";

/**
 * A signed-in session with a fake Django behind the app's own /api/auth/* and
 * /api/dorms/* routes. Dates are relative to today, like the real data.
 */
const iso = (d: Date) => d.toISOString().slice(0, 10);
const monthsAgo = (n: number) => {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return iso(d);
};

export function smallDorm() {
  return {
    version: 0,
    seededAt: iso(new Date()),
    properties: [{ id: "1", name: "Общежитие на Толе би", city: "Алматы" }],
    buildings: [{ id: "1", propertyId: "1", name: "Корпус 1", short: "К1", floors: 3, entrances: 1, aptsPerFloor: 1, address: "ул. Толе би, 101" }],
    apartments: [{ id: "1", buildingId: "1", entrance: 1, floor: 2, number: 1, gender: "m" }, { id: "2", buildingId: "1", entrance: 1, floor: 3, number: 2, gender: "f" }],
    rooms: [{ id: "1", apartmentId: "1", index: 1, capacity: 2, price: 90000 }, { id: "2", apartmentId: "2", index: 1, capacity: 2, price: 90000 }],
    beds: [{ id: "1", roomId: "1", index: 1 }, { id: "2", roomId: "1", index: 2 }, { id: "3", roomId: "2", index: 1 }, { id: "4", roomId: "2", index: 2 }],
    residents: [{ id: "r-1", fullName: "Ахметов Марат", phone: "+7 701 234 56 78", iin: null, gender: "m", createdAt: monthsAgo(1) }],
    stays: [{ id: "s-1", residentId: "r-1", bedId: "1", checkIn: monthsAgo(1), checkOut: null, monthlyPrice: 90000, endedAt: null, source: "phone", createdBy: "Айгерим Садыкова" }],
    bookings: [],
    payments: [],
    chats: [],
    blocks: [],
    cleaning: [],
  };
}

type Organization = { id: number; name: string } | null;

export interface LiveServer {
  /** Action names the app posted, with their bodies. */
  actions: { name: string; body: unknown }[];
}

export async function fakeBackend(page: Page, opts: { organization: Organization; data: ReturnType<typeof smallDorm> | null }): Promise<LiveServer> {
  let isSignedIn = false;
  let { organization, data } = opts;
  const server: LiveServer = { actions: [] };
  const user = { id: 1, email: "owner@example.com", name: "Айгерим Садыкова" };

  await page.route("**/api/auth/me", (r) => r.fulfill(isSignedIn ? { json: { user } } : { status: 401, json: { user: null } }));
  await page.route("**/api/auth/login", async (r) => {
    const body = r.request().postDataJSON() as { email: string; password: string };
    if (body.password !== "right-password") return r.fulfill({ status: 401, json: { error: "Неверный email или пароль" } });
    isSignedIn = true;
    return r.fulfill({ json: { user } });
  });
  await page.route("**/api/auth/logout", (r) => {
    isSignedIn = false;
    return r.fulfill({ status: 204 });
  });
  await page.route("**/api/dorms/snapshot", (r) =>
    r.fulfill({ json: { today: iso(new Date()), user: { name: user.name }, organization, role: organization ? "owner" : null, data: organization ? data : null } }));
  await page.route("**/api/dorms/organizations", (r: Route) => {
    const { name } = r.request().postDataJSON() as { name: string };
    organization = { id: 1, name };
    data = data ?? { ...smallDorm(), properties: [], buildings: [], apartments: [], rooms: [], beds: [], residents: [], stays: [] };
    return r.fulfill({ status: 201, json: organization });
  });
  await page.route("**/api/dorms/actions/*", (r: Route) => {
    const name = r.request().url().split("/").at(-1)!;
    const body = r.request().postDataJSON() as Record<string, unknown>;
    server.actions.push({ name, body });
    if (name === "acceptPayment") {
      const payment = { id: `p-${server.actions.length}`, stayId: body.stayId, residentId: "r-1", amount: body.amount, method: body.method, kind: "payment", date: iso(new Date()), note: null };
      return r.fulfill({ json: { upsert: { payments: [payment] }, remove: {} } });
    }
    return r.fulfill({ status: 400, json: { error: "Не поддерживается в тесте" } });
  });
  return server;
}

export async function signIn(page: Page, path = "/home"): Promise<void> {
  await page.goto(path);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByLabel("Email").fill("owner@example.com");
  await page.getByLabel("Пароль", { exact: true }).fill("right-password");
  await page.getByRole("button", { name: "Войти" }).click();
}
