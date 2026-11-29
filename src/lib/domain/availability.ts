/**
 * Bed availability over time. Every stay, booking and block is a half-open
 * interval [start, end) on a bed; `end === null` means open-ended. Any save
 * re-checks the WHOLE period against all of them, so two admins can never
 * book one bed for overlapping dates (Django: same check in a transaction).
 */
import type { DormData, ISODate } from "@/lib/types";
import { addDaysISO } from "./dates";
import { dateDay } from "@/lib/format";

export interface Period {
  start: ISODate;
  end: ISODate | null;
}

export type IntervalKind = "stay" | "booking" | "block";

export interface Interval extends Period {
  kind: IntervalKind;
  id: string;
  bedId: string;
}

export interface Ignore {
  stayId?: string;
  bookingId?: string;
  blockId?: string;
}

/** Half-open overlap: [a.start, a.end) ∩ [b.start, b.end) ≠ ∅. */
export const overlaps = (a: Period, b: Period): boolean =>
  (b.end === null || a.start < b.end) && (a.end === null || b.start < a.end);

/** End of an active stay: an overdue check-out still holds the bed until it is processed. */
function stayEnd(checkOut: ISODate | null, endedAt: ISODate | null, today: ISODate): ISODate | null {
  if (endedAt) return endedAt;
  if (!checkOut) return null;
  return checkOut > today ? checkOut : addDaysISO(today, 1);
}

export function bedIntervals(data: DormData, today: ISODate, onlyBedId?: string): Map<string, Interval[]> {
  const map = new Map<string, Interval[]>();
  const add = (i: Interval) => {
    if (onlyBedId && i.bedId !== onlyBedId) return;
    if (i.end !== null && i.end <= i.start) return; // e.g. checked in and out the same day
    const list = map.get(i.bedId);
    if (list) list.push(i);
    else map.set(i.bedId, [i]);
  };
  for (const s of data.stays) add({ kind: "stay", id: s.id, bedId: s.bedId, start: s.checkIn, end: stayEnd(s.checkOut, s.endedAt, today) });
  for (const b of data.bookings) add({ kind: "booking", id: b.id, bedId: b.bedId, start: b.from, end: b.until });
  for (const b of data.blocks) add({ kind: "block", id: b.id, bedId: b.bedId, start: b.from, end: b.until });
  for (const list of map.values()) list.sort((a, b) => a.start.localeCompare(b.start));
  return map;
}

const isIgnored = (i: Interval, ignore: Ignore): boolean =>
  (i.kind === "stay" && i.id === ignore.stayId) ||
  (i.kind === "booking" && i.id === ignore.bookingId) ||
  (i.kind === "block" && i.id === ignore.blockId);

export function conflictsFor(data: DormData, bedId: string, period: Period, today: ISODate, ignore: Ignore = {}): Interval[] {
  return (bedIntervals(data, today, bedId).get(bedId) ?? []).filter((i) => !isIgnored(i, ignore) && overlaps(i, period));
}

const until = (end: ISODate | null): string => (end ? `до ${dateDay(end)}` : "без срока");

/** Human reason, shown as the error when a save is refused. */
export function describeConflict(c: Interval, data: DormData): string {
  if (c.kind === "booking") {
    const b = data.bookings.find((x) => x.id === c.id);
    return `Пересекается с бронью: ${b?.fullName ?? "—"}, с ${dateDay(c.start)} ${until(c.end)}`;
  }
  if (c.kind === "block") return `Место заблокировано с ${dateDay(c.start)} ${until(c.end)}`;
  const s = data.stays.find((x) => x.id === c.id);
  const r = data.residents.find((x) => x.id === s?.residentId);
  return `Место занято: ${r?.fullName ?? "жилец"}, ${until(c.end)}`;
}

/** Beds with no stay, booking or block anywhere in the period. */
export function freeForPeriod(data: DormData, period: Period, today: ISODate): Set<string> {
  const intervals = bedIntervals(data, today);
  return new Set(data.beds.filter((b) => !(intervals.get(b.id) ?? []).some((i) => overlaps(i, period))).map((b) => b.id));
}
