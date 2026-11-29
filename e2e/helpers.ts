import { expect, type Page } from "@playwright/test";

/** Fresh demo data, opened with "Посмотреть демо" on the sign-in screen. */
export async function unlock(page: Page, path = "/home"): Promise<void> {
  await page.goto("/home");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole("heading", { name: "Вход" })).toBeVisible();
  await page.getByRole("button", { name: "Посмотреть демо" }).click();
  await expect(page.getByRole("navigation", { name: "Основное меню" }).first()).toBeVisible();
  if (path !== "/home") await page.goto(path);
}
