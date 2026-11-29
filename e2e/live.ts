import type { Page, Route } from "@playwright/test";

/**
 * A signed-in session with a fake Django in the browser. Dates are relative
 * to today, like the real data.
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
  /** Bodies of «Запросить доступ». */
  accessRequests: unknown[];
}

/** Like Django with django-cors-headers: CORS headers on every answer, preflights answered. */
function cors(route: Route) {
  const origin = route.request().headers().origin ?? "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "authorization, content-type, accept",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  };
}

function reply(route: Route, json: unknown, status = 200) {
  if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors(route) });
  return route.fulfill({ status, json, headers: cors(route) });
}

const body = (route: Route) => (route.request().method() === "OPTIONS" ? {} : (route.request().postDataJSON() as Record<string, unknown>));

/**
 * A fake Django (experimental_admin_back) behind the URLs the browser calls
 * directly: /api/v1/common/auth/* and /api/v1/dorms/*. Anything else under
 * /api/v1 is refused, so a test can never reach a real backend.
 */
export async function fakeBackend(page: Page, opts: { organization: Organization; data: ReturnType<typeof smallDorm> | null }): Promise<LiveServer> {
  let { organization, data } = opts;
  const server: LiveServer = { actions: [], accessRequests: [] };
  const user = { id: 1, email: "owner@example.com", first_name: "Айгерим", last_name: "Садыкова" };
  const isAuthorized = (route: Route) => route.request().headers().authorization === "Bearer access-1";

  // registered first = lowest priority: the catch-all
  await page.route("**/api/v1/**", (r) => reply(r, { detail: "Not found (e2e)" }, 404));
  await page.route("**/api/v1/common/auth/login/", (r) => {
    const b = body(r);
    if (r.request().method() !== "OPTIONS" && b.password !== "right-password") return reply(r, { error: "Неверный email или пароль." }, 401);
    return reply(r, { user, access: "access-1", refresh: "refresh-1" });
  });
  await page.route("**/api/v1/common/auth/token/refresh/", (r) =>
    reply(r, body(r).refresh === "refresh-1" || r.request().method() === "OPTIONS" ? { access: "access-1" } : { detail: "Token is invalid" }, body(r).refresh === "refresh-1" || r.request().method() === "OPTIONS" ? 200 : 401));
  await page.route("**/api/v1/common/auth/me/", (r) => (r.request().method() === "OPTIONS" || isAuthorized(r) ? reply(r, user) : reply(r, { detail: "no" }, 401)));
  await page.route("**/api/v1/common/auth/logout/", (r) => reply(r, { message: "Вы вышли из системы." }));
  await page.route("**/api/v1/common/auth/request-access/", (r) => {
    if (r.request().method() !== "OPTIONS") server.accessRequests.push(body(r));
    return reply(r, { success: true, message: "Заявка принята." }, 201);
  });
  await page.route("**/api/v1/dorms/snapshot/", (r) =>
    reply(r, { today: iso(new Date()), user: { name: "Айгерим Садыкова" }, organization, role: organization ? "owner" : null, data: organization ? data : null }));
  await page.route("**/api/v1/dorms/organizations/", (r) => {
    if (r.request().method() === "OPTIONS") return reply(r, {});
    const { name } = body(r) as { name: string };
    organization = { id: 1, name };
    data = data ?? { ...smallDorm(), properties: [], buildings: [], apartments: [], rooms: [], beds: [], residents: [], stays: [] };
    return reply(r, organization, 201);
  });
  const members = [{ id: 1, email: user.email, name: "Айгерим Садыкова", role: "owner", propertyIds: [] as string[], isYou: true, isActive: true }];
  await page.route("**/api/v1/dorms/staff/", (r) => {
    if (r.request().method() !== "POST") return reply(r, { members });
    const b = body(r) as { email: string; propertyIds: number[] };
    // only accounts that exist and were switched on by the system administrator
    if (b.email !== "admin@company.kz") return reply(r, { error: "Не нашли активную учётную запись с этим email" }, 400);
    const member = { id: members.length + 1, email: b.email, name: "Данияр Ермеков", role: "admin", propertyIds: b.propertyIds.map(String), isYou: false, isActive: true };
    members.push(member);
    return reply(r, { member }, 201);
  });
  await page.route("**/api/v1/dorms/staff/*/", (r) => {
    if (r.request().method() === "DELETE") return r.fulfill({ status: 204, headers: cors(r) });
    return reply(r, {});
  });
  await page.route("**/api/v1/dorms/actions/*/", (r) => {
    if (r.request().method() === "OPTIONS") return reply(r, {});
    const name = r.request().url().split("/").at(-2)!;
    const b = body(r);
    server.actions.push({ name, body: b });
    if (name === "importResidents") {
      const rows = b.rows as { line: number; bedId: string; fullName: string; phone: string; gender: string; checkIn: string; monthlyPrice: number }[];
      return reply(r, {
        upsert: {
          residents: rows.map((x) => ({ id: `imp-${x.line}`, fullName: x.fullName, phone: x.phone, iin: null, gender: x.gender, createdAt: iso(new Date()) })),
          stays: rows.map((x) => ({ id: `imp-s-${x.line}`, residentId: `imp-${x.line}`, bedId: x.bedId, checkIn: x.checkIn, checkOut: null, monthlyPrice: x.monthlyPrice, endedAt: null, source: "organization", createdBy: "Импорт" })),
        },
        remove: {},
      });
    }
    if (name === "acceptPayment") {
      const payment = { id: `p-${server.actions.length}`, stayId: b.stayId, residentId: "r-1", amount: b.amount, method: b.method, kind: "payment", date: iso(new Date()), note: null };
      return reply(r, { upsert: { payments: [payment] }, remove: {} });
    }
    return reply(r, { error: "Не поддерживается в тесте" }, 400);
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
