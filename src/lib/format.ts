import { format } from "date-fns";
import { ru } from "date-fns/locale";
import type { ISODate } from "@/lib/types";
import { daysBetween, fromISO } from "@/lib/domain/dates";

const NBSP = " ";
const moneyFmt = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });

export const money = (n: number): string => `${moneyFmt.format(n).replace(/\s/g, NBSP)}${NBSP}₸`;

/** 1 250 000 → "1,3 млн ₸", 45 000 → "45 тыс ₸" */
export function moneyShort(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(".", ",").replace(",0", "")}${NBSP}млн${NBSP}₸`;
  if (abs >= 10_000) return `${Math.round(n / 1000)}${NBSP}тыс${NBSP}₸`;
  return money(n);
}

/** plural(5, ["день", "дня", "дней"]) → "дней" */
export function plural(n: number, forms: readonly [string, string, string]): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b === 1) return forms[0];
  if (b >= 2 && b <= 4) return forms[1];
  return forms[2];
}

export const countLabel = (n: number, forms: readonly [string, string, string]): string => `${n}${NBSP}${plural(n, forms)}`;

export const DAYS = ["день", "дня", "дней"] as const;
export const BEDS = ["место", "места", "мест"] as const;
export const PEOPLE = ["человек", "человека", "человек"] as const;
export const MONTHS = ["месяц", "месяца", "месяцев"] as const;

export const dateShort = (d: ISODate): string => format(fromISO(d), "d MMM", { locale: ru }).replace(".", "");
export const dateLong = (d: ISODate): string => format(fromISO(d), "d MMMM yyyy", { locale: ru });
export const dateDay = (d: ISODate): string => format(fromISO(d), "d MMMM", { locale: ru });
export const monthName = (d: ISODate): string => format(fromISO(d), "LLLL", { locale: ru });
export const timeOf = (iso: string): string => format(new Date(iso), "HH:mm");

/** "сегодня", "завтра", "через 3 дня", "2 дня назад", else a date. */
export function relativeDay(d: ISODate, today: ISODate): string {
  const diff = daysBetween(today, d);
  if (diff === 0) return "сегодня";
  if (diff === 1) return "завтра";
  if (diff === -1) return "вчера";
  if (diff > 1 && diff <= 14) return `через ${countLabel(diff, DAYS)}`;
  if (diff < -1 && diff >= -14) return `${countLabel(-diff, DAYS)} назад`;
  return dateDay(d);
}

export function greeting(hour: number): string {
  if (hour < 5) return "Доброй ночи";
  if (hour < 12) return "Доброе утро";
  if (hour < 18) return "Добрый день";
  return "Добрый вечер";
}

/** "Садыкова Айгерим" → "Айгерим С." */
export function shortName(fullName: string): string {
  const [first, second] = fullName.split(" ");
  return second ? `${second} ${first[0]}.` : first;
}

export const initials = (fullName: string): string =>
  fullName.split(" ").slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
