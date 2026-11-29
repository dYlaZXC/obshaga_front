import { describe, expect, it } from "vitest";
import { countLabel, DAYS, greeting, initials, money, moneyShort, plural, relativeDay, shortName } from "./format";
import { normalizePhone } from "./domain/phone";

const n = (s: string) => s.replace(/ /g, " ");

describe("format", () => {
  it("formats tenge with non-breaking spaces", () => {
    expect(n(money(1_250_000))).toBe("1 250 000 ₸");
    expect(money(45_000)).not.toContain(" ");
  });

  it("shortens large sums", () => {
    expect(n(moneyShort(1_250_000))).toBe("1,3 млн ₸");
    expect(n(moneyShort(2_000_000))).toBe("2 млн ₸");
    expect(n(moneyShort(45_400))).toBe("45 тыс ₸");
    expect(n(moneyShort(5_000))).toBe("5 000 ₸");
  });

  it("picks Russian plural forms", () => {
    expect(plural(1, DAYS)).toBe("день");
    expect(plural(3, DAYS)).toBe("дня");
    expect(plural(11, DAYS)).toBe("дней");
    expect(plural(21, DAYS)).toBe("день");
    expect(n(countLabel(25, DAYS))).toBe("25 дней");
  });

  it("describes relative days", () => {
    expect(relativeDay("2026-11-28", "2026-11-28")).toBe("сегодня");
    expect(relativeDay("2026-11-29", "2026-11-28")).toBe("завтра");
    expect(relativeDay("2026-11-27", "2026-11-28")).toBe("вчера");
    expect(n(relativeDay("2026-12-01", "2026-11-28"))).toBe("через 3 дня");
    expect(n(relativeDay("2026-11-20", "2026-11-28"))).toBe("8 дней назад");
    expect(relativeDay("2027-02-01", "2026-11-28")).toBe("1 февраля");
  });

  it("greets by time of day", () => {
    expect(greeting(3)).toBe("Доброй ночи");
    expect(greeting(9)).toBe("Доброе утро");
    expect(greeting(14)).toBe("Добрый день");
    expect(greeting(20)).toBe("Добрый вечер");
  });

  it("builds short names and initials", () => {
    expect(shortName("Садыкова Айгерим")).toBe("Айгерим С.");
    expect(shortName("Мадина")).toBe("Мадина");
    expect(initials("Садыкова Айгерим")).toBe("СА");
  });
});

describe("normalizePhone", () => {
  it.each([
    ["87011234567", "+7 701 123 45 67"],
    ["+7 (701) 123-45-67", "+7 701 123 45 67"],
    ["7011234567", "+7 701 123 45 67"],
  ])("normalizes %s", (raw, out) => expect(normalizePhone(raw)).toBe(out));

  it.each(["123", "+7 401 123 45 67", "870112345678"])("rejects %s", (raw) => expect(normalizePhone(raw)).toBeNull());
});
