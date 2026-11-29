import { addDays, addMonths, differenceInCalendarDays, format, parseISO } from "date-fns";
import type { ISODate } from "@/lib/types";

export const toISO = (d: Date): ISODate => format(d, "yyyy-MM-dd");
export const fromISO = (s: ISODate): Date => parseISO(s);
export const todayISO = (): ISODate => toISO(new Date());
/** Local wall-clock datetime (no `Z`), so its date part matches `todayISO()`. */
export const nowLocalISO = (): string => format(new Date(), "yyyy-MM-dd'T'HH:mm:ss");

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
/** Strict `YYYY-MM-DD` that is also a real calendar day (rejects 2026-02-30). */
export const isValidISO = (s: string): boolean => ISO_RE.test(s) && !Number.isNaN(fromISO(s).getTime()) && toISO(fromISO(s)) === s;

export const addMonthsISO = (s: ISODate, months: number): ISODate => toISO(addMonths(fromISO(s), months));
export const addDaysISO = (s: ISODate, days: number): ISODate => toISO(addDays(fromISO(s), days));

/** `b - a` in calendar days. */
export const daysBetween = (a: ISODate, b: ISODate): number =>
  differenceInCalendarDays(fromISO(b), fromISO(a));

export const minISO = (...dates: (ISODate | null | undefined)[]): ISODate | null => {
  const present = dates.filter((d): d is ISODate => Boolean(d));
  return present.length ? present.reduce((m, d) => (d < m ? d : m)) : null;
};

/** The dorms' wall clock (dorms/domain.py → DORMS_TIME_ZONE): the server decides "today" by it. */
export const DORM_TIME_ZONE = "Asia/Almaty";

/** `YYYY-MM-DDTHH:mm:ss` on a time zone's wall clock. */
export function nowInZone(zone: string, at: Date = new Date()): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}
