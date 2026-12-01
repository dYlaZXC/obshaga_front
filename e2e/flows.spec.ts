import { expect, test } from "@playwright/test";
import { unlock } from "./helpers";
import { fakeBackend, signIn, smallDorm } from "./live";

test("sign-in: a wrong password is refused, a newcomer starts an organization, «Выйти» signs out", async ({ page }) => {
  // Django is faked in the browser: the app calls /api/v1/common/auth/* and /api/v1/dorms/* directly
  await fakeBackend(page, { organization: null, data: null });

  await page.goto("/home");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole("heading", { name: "Вход" })).toBeVisible();

  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Введите" })).toHaveText("Введите email и пароль");

  await page.getByLabel("Email").fill("owner@example.com");
  await page.getByLabel("Пароль", { exact: true }).fill("wrong");
  await page.getByRole("button", { name: "Показать пароль" }).click();
  await expect(page.getByLabel("Пароль", { exact: true })).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Неверный" })).toHaveText("Неверный email или пароль");
  await expect(page.getByLabel("Пароль", { exact: true })).toHaveValue("");

  await page.getByLabel("Пароль", { exact: true }).fill("right-password");
  await page.getByRole("button", { name: "Войти" }).click();

  // first sign-in: no organization yet
  await expect(page.getByRole("heading", { name: "Как называется ваша организация?" })).toBeVisible();
  await page.getByLabel("Название организации").fill("ТОО «Общага»");
  await page.getByRole("button", { name: "Продолжить" }).click();
  await expect(page.getByRole("heading", { name: "Добавьте первое общежитие" })).toBeVisible();
  await expect(page.getByText("ТОО «Общага» · шаг 2 из 2")).toBeVisible();
  await page.getByRole("link", { name: "Добавить объект" }).click();
  await expect(page.getByRole("heading", { name: "Новый объект" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Сбросить демо" })).toHaveCount(0);

  await page.goto("/home");
  await page.getByRole("button", { name: "Выйти" }).click();
  await expect(page.getByRole("heading", { name: "Вход" })).toBeVisible();
});

test("signed in: the data comes from the server and a payment is saved there", async ({ page }) => {
  const server = await fakeBackend(page, { organization: { id: 1, name: "ТОО «Общага»" }, data: smallDorm() });
  await signIn(page, "/residents");
  await page.getByText("Ахметов Марат").first().click();

  const sheet = page.getByRole("dialog", { name: "Ахметов Марат" });
  await expect(sheet.getByText("Долг", { exact: true }).first()).toBeVisible();
  await sheet.getByRole("button", { name: "Оплата", exact: true }).click();
  await page.getByRole("dialog", { name: "Принять оплату" }).getByRole("button", { name: /^Принять/ }).click();
  await expect(page.getByText(/Оплата .* принята/)).toBeVisible();

  expect(server.actions).toEqual([{ name: "acceptPayment", body: expect.objectContaining({ stayId: "s-1", method: "kaspi" }) }]);
  await expect(sheet.getByText(/Баланс|Аванс|Оплачено/).first()).toBeVisible();
  // the demo-only controls are gone for real accounts
  await expect(page.getByText("Смотреть как")).toHaveCount(0);
});

test("signed in: opening the demo in another tab does not turn this tab into the demo", async ({ page, context }) => {
  await fakeBackend(page, { organization: { id: 1, name: "ТОО «Общага»" }, data: smallDorm() });
  await signIn(page, "/residents");
  await expect(page.getByText("Ахметов Марат").first()).toBeVisible();

  const demo = await context.newPage();
  await demo.goto("/demo");
  await expect(demo.getByRole("navigation", { name: "Основное меню" }).first()).toBeVisible();

  await page.reload();
  await expect(page.getByText("Ахметов Марат").first()).toBeVisible();
  await expect(page.getByText("Смотреть как")).toHaveCount(0);
  // and the demo tab stays the demo
  await demo.reload();
  await expect(demo.getByRole("navigation", { name: "Основное меню" }).first()).toBeVisible();
  await expect(demo.getByText("Ахметов Марат")).toHaveCount(0);
});

test("«Посмотреть демо» opens the demo without an account", async ({ page }) => {
  await unlock(page);
  await expect(page.getByText("Занято сейчас")).toBeVisible();
});

test("accepting the full debt clears the resident's debt", async ({ page }) => {
  await unlock(page, "/residents?f=debt&sort=debt");
  const firstRow = page.locator("tbody tr").first();
  const name = (await firstRow.locator("td").first().locator("span.block").first().textContent())!.trim();
  await firstRow.click();

  const sheet = page.getByRole("dialog", { name });
  await expect(sheet.getByText("Долг", { exact: true }).first()).toBeVisible();
  await sheet.getByRole("button", { name: "Оплата", exact: true }).click();

  const pay = page.getByRole("dialog", { name: "Принять оплату" });
  await pay.getByRole("button", { name: /^Принять/ }).click();
  await expect(page.getByText(/Оплата .* принята/)).toBeVisible();
  await expect(sheet.getByText(/Баланс|Аванс/).first()).toBeVisible();
});

test("check-in from the board occupies a free bed", async ({ page }) => {
  await unlock(page, "/board?s=free");
  const before = Number(await page.getByRole("button", { name: /^Свободно \d/ }).locator("span.tnum").textContent());

  await page.locator('button[aria-label*="свободно"]:not([aria-label*="свободно 0 "])').first().click();
  await page.getByRole("dialog").getByRole("button", { name: /^Заселить на место/ }).first().click();

  const form = page.getByRole("dialog", { name: /Заселить жильца|Заселение по брони/ });
  await form.getByLabel("Имя и фамилия").fill("Тестова Айгуль");
  await form.getByLabel("Телефон (WhatsApp)").fill("87011112233");
  await form.locator('button[type="submit"]').click();
  await expect(page.getByText(/Заселили|Жилец заселён/)).toBeVisible();

  await page.keyboard.press("Escape");
  const after = Number(await page.getByRole("button", { name: /^Свободно \d/ }).locator("span.tnum").textContent());
  expect(after).toBe(before - 1);
});

test("check-in form validates name and phone", async ({ page }) => {
  await unlock(page);
  await page.getByRole("button", { name: "Заселить" }).first().click();
  const form = page.getByRole("dialog", { name: "Заселить жильца" });
  await form.getByRole("option").first().click();
  await form.getByLabel("Телефон (WhatsApp)").fill("123");
  await form.locator('button[type="submit"]').click();
  await expect(form.getByText("Укажите имя и фамилию")).toBeVisible();
  await expect(form.getByText(/Номер вида/)).toBeVisible();
});

test("command palette finds a resident by name", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard shortcut is desktop-only");
  await unlock(page);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Поиск" }).fill("Ахмет");
  await expect(page.getByRole("option").first()).toContainText("Ахмет");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/[?&]r=/);
});

test("sending a chat message shows it in the thread", async ({ page }) => {
  await unlock(page, "/chats");
  // the list is hidden on phones while a thread is open, so not a role query
  const threads = page.locator(`aside[aria-label="Диалоги"]`);
  await threads.locator("li button").first().click();
  await page.getByLabel("Сообщение").fill("Проверка связи");
  await page.getByRole("button", { name: "Отправить" }).click();
  await expect(page.getByText("Проверка связи", { exact: true })).toBeVisible();
  await expect(threads.locator("li").first()).toContainText("Вы: Проверка связи");
});

test("admin role hides money", async ({ page, isMobile }) => {
  test.skip(isMobile, "role switch lives in the desktop sidebar");
  await unlock(page);
  await page.getByRole("button", { name: "Админ", exact: true }).click();
  await expect(page.getByText(/Поступило за/)).toHaveCount(0);
  await page.goto("/money");
  await expect(page.getByText("Раздел для владельца")).toBeVisible();
});

test("closing the resident card returns focus to the row that opened it", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard flow");
  await unlock(page, "/residents");
  const opener = page.locator("tbody tr").first().getByRole("button");
  await opener.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
});

// ── ТЗ scenarios for the board ──────────────────────────────────────────

test("scenario 1: find a bed free for 3 months and book it from the bed card", async ({ page }) => {
  await unlock(page, "/board?v=calendar");
  await page.getByRole("button", { name: "3 мес", exact: true }).click();
  await expect(page.getByText(/Подходит \d+ мест/)).toBeVisible();

  // keyboard-friendly path: row button → bed card → Бронь (no pointer-only action needed)
  const freeRow = page.locator("section[aria-label='Календарь мест'] .group:not(.opacity-35) button[aria-label*='открыть карточку места']").first();
  await freeRow.click();
  const card = page.getByRole("dialog").filter({ hasText: "Основание" });
  await card.getByRole("button", { name: "Бронь" }).click();

  const form = page.getByRole("dialog", { name: "Новая бронь" });
  await expect(form.getByText("Свободно на весь срок")).toBeVisible();
  await form.getByLabel("Имя и фамилия").fill("Срокова Дана");
  await form.getByLabel("Телефон (WhatsApp)").fill("87019998877");
  await form.getByLabel("Источник брони").selectOption("instagram");
  await form.locator('button[type="submit"]').click();
  await expect(page.getByText(/Забронировали с/)).toBeVisible();
});

test("scenario 2: a blocked bed explains why it is unavailable", async ({ page }) => {
  await unlock(page, "/board?s=blocked");
  await page.locator('button[aria-label*="не сдаётся"]').first().click();
  const apt = page.getByRole("dialog").first();
  await apt.getByRole("button", { name: /Не сдаётся/ }).first().click();
  const card = page.getByRole("dialog").filter({ hasText: "Основание" });
  await expect(card.getByText(/Ремонт|Закрыто/).first()).toBeVisible();
  await expect(card.getByText(/Поставил:/).first()).toBeVisible();
});

test("scenario 3: the period is re-checked — blocking an occupied bed is refused", async ({ page }) => {
  await unlock(page, "/board?s=busy");
  await page.locator('button[aria-label^="Квартира"]').first().click();
  await page.getByRole("dialog").first().getByRole("button", { name: /Место \d+: .*(оплачено до|долг ).*Открыть карточку места/ }).first().click(); // a lived-in bed
  const card = page.getByRole("dialog").filter({ hasText: "Основание" });
  await card.getByRole("button", { name: "Блокировка" }).click();
  const dlg = page.getByRole("dialog", { name: "Заблокировать место" });
  await expect(dlg.getByRole("alert")).toContainText(/Место занято|Пересекается/);
  await expect(dlg.getByRole("button", { name: "Заблокировать" })).toBeDisabled();
});

test("owner opens a board from the properties table; admin with one property goes straight to the board", async ({ page, isMobile }) => {
  await unlock(page, "/properties");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Объекты");
  await expect(page.getByRole("heading", { name: "Общежития" })).toBeVisible();
  await page.getByRole("button", { name: "Шахматка: Общежитие на Абая" }).click();
  await expect(page).toHaveURL(/\/board/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Общежитие на Абая");
  // one building → no building tabs
  await expect(page.getByRole("group", { name: "Корпус" })).toHaveCount(0);

  // the header names the property and leads back to "Объекты", where it is picked
  await page.goto("/residents");
  await page.getByRole("link", { name: "Общежитие на Абая. Сменить объект" }).click();
  await expect(page).toHaveURL(/\/properties$/);
  await page.getByRole("group", { name: "Объект" }).getByRole("button", { name: "Общежитие на Сатпаева" }).click();
  await expect(page.getByRole("row", { name: /Общежитие на Сатпаева \(выбран\)/ })).toHaveAttribute("aria-current", "true");
  await page.getByRole("button", { name: "Шахматка: Общежитие на Сатпаева" }).click();
  await expect(page.getByRole("group", { name: "Корпус" })).toBeVisible();

  test.skip(isMobile, "breadcrumb and role switch live in the desktop layout");
  // breadcrumb leads back to the table
  await page.getByRole("navigation", { name: "Путь" }).getByRole("link", { name: "Объекты" }).click();
  await expect(page).toHaveURL(/\/properties/);

  await page.getByRole("button", { name: "Админ", exact: true }).click();
  // one property: the table makes no sense, the menu links to the board itself
  await expect(page).toHaveURL(/\/board/);
  const menu = page.getByRole("navigation", { name: "Основное меню" }).first();
  await expect(menu.getByRole("link", { name: /Шахматка/ })).toBeVisible();
  await expect(menu.getByRole("link", { name: /Объекты/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Общежитие на/, expanded: false })).toHaveCount(0);
});

test("Объекты sections: sidebar sub-items on desktop, tabs on phones", async ({ page, isMobile }) => {
  await unlock(page, "/properties");
  const sections = isMobile
    ? page.getByRole("navigation", { name: "Разделы объектов" })
    : page.getByRole("navigation", { name: "Основное меню" }).first();
  // only one of the two is on screen at a time
  await expect(page.getByRole("navigation", { name: "Разделы объектов" })).toBeVisible({ visible: isMobile });
  await expect(sections.getByRole("link", { name: "Список" })).toHaveAttribute("aria-current", "page");
  await sections.getByRole("link", { name: "Аналитика" }).click();
  await expect(page).toHaveURL(/\/properties\/analytics/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Аналитика");
  await sections.getByRole("link", { name: "Шахматка" }).click();
  await expect(page).toHaveURL(/\/board/);
  await expect(sections.getByRole("link", { name: "Шахматка" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("group", { name: "Корпус" })).toBeVisible();
});

test("analytics: KPIs, period filter, table twin, keyboard crosshair", async ({ page, isMobile }) => {
  await unlock(page, "/properties/analytics");
  const section = page.getByRole("region", { name: "Аналитика" });
  await expect(section.getByText("Загрузка сегодня")).toBeVisible();
  await expect(section.getByText("Поступления за 30 дней")).toBeVisible();

  await section.getByRole("button", { name: "3 мес", exact: true }).click();
  await expect(page).toHaveURL(/period=3/);
  const occupancy = section.locator("details").first();
  await occupancy.locator("summary").click();
  // 3 months → 3 rows + header in the table twin
  await expect(occupancy.locator("tbody tr")).toHaveCount(3);

  test.skip(isMobile, "keyboard crosshair is checked on desktop");
  await section.getByRole("img", { name: /Загрузка по месяцам/ }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(section.getByText(/октябрь 2026/).first()).toBeVisible();
});

test("board hover card: opens on hover, lights up the pointed bed, can be hovered, Esc closes it", async ({ page, isMobile }) => {
  test.skip(isMobile, "hover is a desktop interaction; a tap opens the apartment sheet");
  await unlock(page, "/board");
  const tile = page.getByRole("button", { name: /^Квартира 22,/ });
  const box = (await tile.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 30);
  const card = page.getByRole("tooltip");
  await expect(card).toContainText("Квартира 22");
  await expect(tile).toHaveAttribute("aria-describedby", /hovercard-/);

  const cb = (await card.boundingBox())!;
  await page.mouse.move(cb.x + 30, cb.y + 30, { steps: 4 });
  await expect(card).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
});

test("building view: windows light up by free beds, pin opens the plan, keyboard walks the windows", async ({ page, isMobile }) => {
  await unlock(page, "/board?v=building");
  await expect(page.getByRole("group", { name: /Здания объекта/ })).toBeVisible();
  // a phone shows one building per page, so check the first one
  const pin = page.getByRole("button", { name: /^Корпус 1, .+: свободно \d+ из \d+/ });
  await expect(pin).toBeVisible();
  // the period filter narrows what the pins count
  await page.getByRole("button", { name: "3 мес", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Корпус 1, .+: подходит \d+ из \d+/ })).toBeVisible();

  test.skip(isMobile, "keyboard and hover are desktop interactions");
  await page.locator("rect[id^=win-][tabindex='0']").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tooltip")).toContainText("Квартира");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /^Корпус 2,/ }).click();
  await expect(page).not.toHaveURL(/v=building/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Корпус 2");
});

test("building view pages through many buildings: strip, arrows, a page fits the card", async ({ page, isMobile }) => {
  test.skip(isMobile, "one building per page on a phone; the paging itself is the same");
  await unlock(page, "/board?v=building");
  await expect(page.getByRole("group", { name: /Здания объекта/ })).toBeVisible();
  // test data only: clone the property's buildings until there are nine
  await page.evaluate(() => {
    type Row = { id: string; [k: string]: unknown };
    const raw = JSON.parse(localStorage.getItem("hostel-mvp") ?? "{}");
    const d = raw.state.data as { buildings: Row[]; apartments: Row[]; rooms: Row[]; beds: Row[] };
    const src = d.buildings.filter((b) => b.propertyId === d.buildings[0].propertyId);
    for (let k = src.length; k < 9; k += 1) {
      const b = src[k % src.length];
      const nb = { ...b, id: `${b.id}-x${k}`, name: `Корпус ${k + 1}`, address: `ул. Новая, ${k + 1}` };
      d.buildings.push(nb);
      for (const a of d.apartments.filter((x) => x.buildingId === b.id)) {
        const na = { ...a, id: `${a.id}-x${k}`, buildingId: nb.id };
        d.apartments.push(na);
        for (const r of d.rooms.filter((x) => x.apartmentId === a.id)) {
          const nr = { ...r, id: `${r.id}-x${k}`, apartmentId: na.id };
          d.rooms.push(nr);
          for (const bd of d.beds.filter((x) => x.roomId === r.id)) d.beds.push({ ...bd, id: `${bd.id}-x${k}`, roomId: nr.id });
        }
      }
    }
    localStorage.setItem("hostel-mvp", JSON.stringify(raw));
  });
  await page.reload();

  const strip = page.getByRole("navigation", { name: "Корпуса на макете" });
  // how many fit a page depends on the screen; nine never fit one
  await expect(strip.getByRole("button").nth(1)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Корпус 1, .*Открыть план корпуса$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Корпус 9, .*Открыть план корпуса$/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Предыдущие корпуса" })).toBeDisabled();

  await page.getByRole("button", { name: "Следующие корпуса" }).click();
  await expect(page.getByRole("button", { name: /^Корпус 1, .*Открыть план корпуса$/ })).toHaveCount(0);

  await strip.getByRole("button").last().click();
  await expect(page.getByRole("button", { name: /^Корпус 9, .*Открыть план корпуса$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Следующие корпуса" })).toBeDisabled();
});

test("owner adds a property: shape → preview → empty beds on its board", async ({ page, isMobile }) => {
  test.skip(isMobile, "the same form; the desktop header has the entry button");
  await unlock(page, "/properties");
  await page.getByRole("link", { name: "Добавить объект" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Новый объект");

  // nothing named yet → the form says what is missing
  await page.getByRole("button", { name: "Создать объект" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Укажите" })).toContainText("Укажите название объекта");

  await page.getByLabel(/^Название общежития/).fill("Общежитие на Толе би");
  const first = page.getByRole("group", { name: "Корпус 1" });
  await first.getByLabel("Адрес").fill("ул. Толе би, 101");
  await first.getByLabel("Этажей").fill("6");
  await first.getByRole("button", { name: /2 комн\. · 2\+2/ }).click();
  await page.getByRole("button", { name: "Добавить копию: Корпус 1" }).click();
  const second = page.getByRole("group", { name: "Корпус 2" });
  await second.getByLabel("Адрес").fill("ул. Толе би, 103");

  // 2 buildings × floors 2..6 × 2 entrances × 3 apartments × (2+2) beds
  const preview = page.getByRole("region", { name: "Как будет выглядеть объект" });
  await expect(preview).toContainText("240");

  await page.getByRole("button", { name: "Создать объект" }).click();
  await expect(page).toHaveURL(/\/board\?v=building/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Общежитие на Толе би");
  await expect(page.getByRole("button", { name: /^Корпус 1, ул\. Толе би, 101: свободно 120 из 120/ })).toBeVisible();
});

test("an admin cannot add a property", async ({ page }) => {
  await unlock(page, "/properties/new");
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem("hostel-mvp") ?? "{}");
    raw.state.role = "admin";
    localStorage.setItem("hostel-mvp", JSON.stringify(raw));
  });
  await page.reload();
  await expect(page.getByText("Добавлять объекты может только владелец")).toBeVisible();
  await expect(page.getByRole("button", { name: "Создать объект" })).toHaveCount(0);
});

test("sidebar folds to a rail of icons, remembers it, and unfolds with [", async ({ page, isMobile }) => {
  test.skip(isMobile, "the sidebar is the desktop layout");
  await unlock(page, "/home");
  const menu = page.getByRole("complementary").getByRole("navigation", { name: "Основное меню" });
  await page.getByRole("button", { name: "Свернуть меню" }).click();
  await expect(page.getByRole("button", { name: "Развернуть меню" })).toHaveAttribute("aria-expanded", "false");
  // labels are gone from view, the links keep their names
  await expect(menu.getByText("Жильцы", { exact: true })).toHaveCount(0);
  await menu.getByRole("link", { name: /^Жильцы/ }).click();
  await expect(page).toHaveURL(/\/residents/);

  await page.reload();
  await expect(page.getByRole("button", { name: "Развернуть меню" })).toBeVisible();

  await page.keyboard.press("[");
  await expect(page.getByRole("button", { name: "Свернуть меню" })).toHaveAttribute("aria-expanded", "true");
  await expect(menu.getByText("Жильцы", { exact: true })).toBeVisible();
});

test("landing: explains the product and opens the demo without an account", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Каждое место\.\s*Каждый жилец\.\s*Всё под контролем\./);

  // the board on the landing can be tried: a filter, then a flat's card
  const board = page.locator("#board");
  const debt = board.getByRole("button", { name: /^Долг/ });
  await debt.click();
  await expect(debt).toHaveAttribute("aria-pressed", "true");
  const flat = board.getByRole("button", { name: /^Квартира \d+/ }).nth(5);
  const number = (await flat.getAttribute("aria-label"))!.match(/\d+/)![0];
  await flat.click();
  await expect(board.getByRole("heading", { name: `Квартира ${number}` })).toBeVisible();

  // the day of an administrator: picking a step shows its action
  await page.getByRole("tab", { name: /Выезд/ }).click();
  await expect(page.getByRole("tabpanel").getByRole("heading", { name: "Выселить" })).toBeVisible();
  await page.getByRole("link", { name: "Посмотреть демо" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("navigation", { name: "Основное меню" }).first()).toBeVisible();
  // «Войти» on the landing ends the demo in this tab and leads to the sign-in screen
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Войти" }).first().click();
  await expect(page.getByRole("heading", { name: "Вход" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Вход" })).toBeVisible();
});

test("owner adds a building to the property from the board", async ({ page }) => {
  await unlock(page, "/board");
  await page.getByRole("link", { name: /^Добавить корпус в/ }).click();
  await expect(page.getByRole("heading", { name: "Новый корпус" })).toBeVisible();

  // the name is free («Корпус 3» next to 1 and 2); prices come from the property's own rooms
  await expect(page.getByLabel("Название").first()).toHaveValue("Корпус 3");
  await page.getByRole("button", { name: "Добавить корпус" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "укажите адрес" })).toBeVisible();
  await page.getByLabel("Адрес").first().fill("ул. Сатпаева, 16");
  await page.getByRole("button", { name: "Добавить корпус" }).click();

  await expect(page.getByText(/Корпус «Корпус 3» добавлен/)).toBeVisible();
  await expect(page).toHaveURL(/\/board\?v=building/);
  await page.goto("/board");
  await expect(page.getByRole("link", { name: /^Корпус 3/ }).or(page.getByRole("button", { name: /^Корпус 3/ })).first()).toBeVisible();
});

test("staff fix a resident's phone and cancel a payment entered by mistake", async ({ page }) => {
  await unlock(page, "/residents?f=debt&sort=debt");
  const firstRow = page.locator("tbody tr").first();
  const name = (await firstRow.locator("td").first().locator("span.block").first().textContent())!.trim();
  await firstRow.click();
  const sheet = page.getByRole("dialog", { name });

  await sheet.getByRole("button", { name: "Изменить" }).click();
  const edit = page.getByRole("dialog", { name: "Данные жильца" });
  await edit.getByLabel("Телефон (WhatsApp)").fill("8 701 555 44 33");
  await edit.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByText("Данные жильца сохранены")).toBeVisible();
  await expect(sheet.getByText("+7 701 555 44 33")).toBeVisible();

  await sheet.getByRole("button", { name: "Оплата", exact: true }).click();
  await page.getByRole("dialog", { name: "Принять оплату" }).getByRole("button", { name: /^Принять/ }).click();
  await expect(page.getByText(/Оплата .* принята/)).toBeVisible();

  await sheet.getByRole("button", { name: /^Отменить: оплата/ }).first().click();
  const cancel = page.getByRole("dialog", { name: "Отменить оплату" });
  await expect(cancel.getByRole("button", { name: "Отменить оплату" })).toBeDisabled();
  await cancel.getByLabel("Причина").fill("ошиблись суммой");
  await cancel.getByRole("button", { name: "Отменить оплату" }).click();
  await expect(page.getByText(/^Отменено: оплата/)).toBeVisible();
  await expect(sheet.getByText("Отменённые · 1")).toBeVisible();
  await expect(sheet.getByText("Долг", { exact: true }).first()).toBeVisible();
});

test("owner edits the property: renames a building, changes a price, cannot remove a lived-in building", async ({ page }) => {
  await unlock(page, "/board");
  await page.getByRole("link", { name: /^Настройки объекта/ }).click();
  await expect(page.getByRole("heading", { name: "Настройки объекта", level: 1 })).toBeVisible();

  const first = page.locator("li").filter({ has: page.getByLabel("Адрес") }).first();
  await first.getByLabel("Название").fill("Корпус А");
  await first.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByText("Корпус «Корпус А» сохранён")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Нельзя удалить: В корпусе жили люди/ }).first()).toBeDisabled();

  const price = page.getByLabel("Корпус А, 2-местная, цена");
  await price.fill("61000");
  await page.getByRole("button", { name: "Сохранить цены" }).click();
  await expect(page.getByText("Корпус А: 2-местные — 61 000 ₸")).toBeVisible();
  await expect(price).toHaveValue("61000");
});

test("signed in: the owner gives an existing account access and takes it away", async ({ page }) => {
  await fakeBackend(page, { organization: { id: 1, name: "ТОО «Общага»" }, data: smallDorm() });
  await signIn(page, "/home");
  await page.getByRole("link", { name: /^(Сотрудники|Команда)/ }).filter({ visible: true }).first().click();
  await expect(page.getByRole("heading", { name: "Сотрудники", level: 1 })).toBeVisible();

  await page.getByLabel("Email сотрудника").fill("nobody@company.kz");
  await page.getByRole("button", { name: "Добавить", exact: true }).click();
  await expect(page.getByText("Не нашли активную учётную запись с этим email")).toBeVisible();

  await page.getByLabel("Email сотрудника").fill("admin@company.kz");
  await expect(page.getByLabel("Общежитие на Толе би")).toBeChecked(); // the only dorm is preselected
  await page.getByRole("button", { name: "Добавить", exact: true }).click();
  await expect(page.getByText("admin@company.kz теперь администратор: вход по своему паролю")).toBeVisible();
  await expect(page.getByText("В организации · 2")).toBeVisible();

  await page.getByRole("button", { name: "Убрать admin@company.kz из сотрудников" }).click();
  await page.getByRole("button", { name: "Убрать доступ" }).click();
  await expect(page.getByText("admin@company.kz больше не видит общежития")).toBeVisible();
  await expect(page.getByText("В организации · 1")).toBeVisible();
});

test("a new administrator asks for access from the sign-in screen", async ({ page }) => {
  const server = await fakeBackend(page, { organization: null, data: null });
  await page.goto("/home");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: "Запросить доступ" }).click();
  await page.getByLabel("Имя", { exact: true }).fill("Данияр");
  await page.getByLabel("Email", { exact: true }).fill("admin@company.kz");
  await page.getByLabel(/^Пароль/).fill("short");
  await page.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Пароль" })).toHaveText("Пароль — не короче 8 символов");
  await page.getByLabel(/^Пароль/).fill("long-enough-pass");
  await page.getByLabel("Где вы работаете").fill("Общежитие на Толе би, владелец Айгерим");
  await page.getByRole("button", { name: "Отправить заявку" }).click();
  await expect(page.getByRole("heading", { name: "Заявка отправлена" })).toBeVisible();
  expect(server.accessRequests[0]).toMatchObject({ first_name: "Данияр", email: "admin@company.kz", department: "Общага" });
  await page.getByRole("button", { name: "Ко входу" }).click();
  await expect(page.getByRole("heading", { name: "Вход" })).toBeVisible();
});

test("signed in: residents move in from a spreadsheet, bad rows are explained and left out", async ({ page }) => {
  const server = await fakeBackend(page, { organization: { id: 1, name: "ТОО «Общага»" }, data: smallDorm() });
  await signIn(page, "/residents");
  await page.getByRole("link", { name: "Импорт жильцов из Excel" }).click();
  await expect(page.getByRole("heading", { name: "Импорт жильцов", level: 1 })).toBeVisible();

  const csv = [
    "ФИО;Телефон;Квартира;Дата заселения;Пол",
    "Сапарова Айгерим;87011112233;2;01.09.2026;Ж",
    "Касымова Дана;87014445566;1;01.09.2026;Ж",
  ].join("\r\n");
  await page.getByLabel("Файл с жильцами").setInputFiles({ name: "zhiltsy.csv", mimeType: "text/csv", buffer: Buffer.from(csv, "utf-8") });

  await expect(page.getByText("Готово к переносу: 1")).toBeVisible();
  await expect(page.getByText("С ошибками: 1")).toBeVisible();
  await page.getByText("Строки с ошибками — они не перенесутся").click();
  await expect(page.getByText("квартира 1 мужская")).toBeVisible();
  await expect(page.getByText(/В файле нет «Оплачено до» и долга/)).toBeVisible();

  await page.getByRole("button", { name: "Перенести 1 человек" }).click();
  await expect(page.getByText("Перенесли 1 человек")).toBeVisible();
  await expect(page).toHaveURL(/\/residents$/);
  await expect(page.getByText("Сапарова Айгерим").first()).toBeVisible();
  expect(server.actions[0]).toMatchObject({ name: "importResidents", body: { rows: [expect.objectContaining({ line: 2, gender: "f", phone: "+7 701 111 22 33" })] } });
});

test("inventory: staff mark a broken thing, the board shows the flat under «Нужен ремонт», the owner adds a TV everywhere", async ({ page }) => {
  await unlock(page, "/board");
  // a flat with nothing broken yet
  const tile = page.getByRole("button", { name: /^Квартира \d+, (мужская|женская): свободно/ }).filter({ hasNotText: "нужен ремонт" }).first();
  const label = (await tile.getAttribute("aria-label"))!;
  const number = label.match(/^Квартира (\d+)/)![1];
  await tile.click();
  const sheet = page.getByRole("dialog", { name: `Квартира ${number}` });
  await expect(sheet.getByRole("heading", { name: "Инвентарь" })).toBeVisible();

  await sheet.getByLabel("Шкаф: состояние").first().selectOption("repair");
  await sheet.getByLabel("Шкаф: что случилось").first().fill("Сломана дверца");
  await sheet.getByRole("button", { name: "Сохранить" }).first().click();
  await expect(sheet.getByText(/требует внимания: \d+/)).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /^Нужен ремонт/ }).click();
  await expect(page.getByRole("button", { name: new RegExp(`^Квартира ${number}, .*нужен ремонт`) }).first()).toBeVisible();

  await page.goto("/properties/edit");
  await page.getByRole("button", { name: "Вещь", exact: true }).click();
  await page.getByLabel(/^Вещь \d+$/).last().fill("Телевизор");
  await page.getByRole("button", { name: /^Добавить в \d+ комнат/ }).click();
  await expect(page.getByText(/^Добавлено вещей: \d+/)).toBeVisible();
});
