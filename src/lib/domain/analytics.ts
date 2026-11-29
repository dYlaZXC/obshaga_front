import type { BookingSource, DormData, ISODate, Payment, Stay } from "@/lib/types";
import { computeAccount, groupPaymentsByStay } from "./billing";
import { addDaysISO, addMonthsISO, daysBetween } from "./dates";

/**
 * Owner analytics over past data. Pure functions on DormData — the same
 * formulas belong in Django reports. All periods are half-open [from, to).
 */

/** "2026-11" */
export type Month = string;

const monthStart = (m: Month): ISODate => `${m}-01`;
const monthOf = (d: ISODate): Month => d.slice(0, 7);

/** The last `count` months ending with today's month, never before `since`. */
export function monthRange(today: ISODate, count: number, since?: ISODate | null): Month[] {
  const first = since ? monthOf(since) : null;
  const out: Month[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const m = monthOf(addMonthsISO(monthStart(monthOf(today)), -i));
    if (!first || m >= first) out.push(m);
  }
  return out;
}

/** The first day anything happened — charts do not draw months before it. */
export const dataStart = (data: DormData): ISODate | null =>
  data.stays.reduce<ISODate | null>((min, s) => (min === null || s.checkIn < min ? s.checkIn : min), null);

/** When the bed became free: the actual move-out, or "still living" (tomorrow). */
const stayEnd = (s: Stay, today: ISODate): ISODate => s.endedAt ?? addDaysISO(today, 1);

/** Nights of [from, to) that fall inside [winFrom, winTo). */
function overlapNights(from: ISODate, to: ISODate | null, winFrom: ISODate, winTo: ISODate): number {
  const a = from > winFrom ? from : winFrom;
  const b = to !== null && to < winTo ? to : winTo;
  return Math.max(0, daysBetween(a, b));
}

export interface MonthOccupancy {
  month: Month;
  /** Bed-nights someone lived in. */
  occupied: number;
  /** Bed-nights that could be sold: every bed, minus blocked nights. */
  available: number;
  rate: number;
}

/** Occupancy per month in bed-nights; the current month counts up to today. */
export function occupancyByMonth(data: DormData, months: readonly Month[], today: ISODate): MonthOccupancy[] {
  const tomorrow = addDaysISO(today, 1);
  return months.map((month) => {
    const from = monthStart(month);
    const next = addMonthsISO(from, 1);
    const to = next < tomorrow ? next : tomorrow;
    const nights = Math.max(0, daysBetween(from, to));
    const occupied = data.stays.reduce((n, s) => n + overlapNights(s.checkIn, stayEnd(s, today), from, to), 0);
    const blocked = data.blocks.reduce((n, b) => n + overlapNights(b.from, b.until, from, to), 0);
    // A resident outranks a block (see occupancy.ts), so never sell less than was lived in.
    const available = Math.max(occupied, data.beds.length * nights - blocked);
    return { month, occupied, available, rate: available ? occupied / available : 0 };
  });
}

/** Share of sellable beds with someone living there on `date`. */
export function occupancyOn(data: DormData, date: ISODate): number {
  const covers = (from: ISODate, to: ISODate | null) => from <= date && (to === null || date < to);
  const busy = new Set(data.stays.filter((s) => covers(s.checkIn, s.endedAt ?? null)).map((s) => s.bedId));
  const blocked = new Set(data.blocks.filter((b) => covers(b.from, b.until) && !busy.has(b.bedId)).map((b) => b.bedId));
  const sellable = data.beds.length - blocked.size;
  return sellable > 0 ? busy.size / sellable : 0;
}

/** Real incoming money: no internal transfers between stays, no refunds. */
const isIncome = (p: Payment): boolean => p.kind === "payment" && p.method !== "internal";

/** Income between two dates, both inclusive. */
export const revenueBetween = (data: DormData, from: ISODate, to: ISODate): number =>
  data.payments.filter((p) => isIncome(p) && p.date >= from && p.date <= to).reduce((s, p) => s + p.amount, 0);

export function revenueByMonth(data: DormData, months: readonly Month[]): { month: Month; amount: number }[] {
  const sums = new Map<Month, number>(months.map((m) => [m, 0]));
  for (const p of data.payments) {
    const m = monthOf(p.date);
    if (isIncome(p) && sums.has(m)) sums.set(m, (sums.get(m) ?? 0) + p.amount);
  }
  return months.map((month) => ({ month, amount: sums.get(month) ?? 0 }));
}

const checkInsIn = (data: DormData, from: ISODate, to: ISODate): Stay[] =>
  data.stays.filter((s) => s.checkIn >= from && s.checkIn <= to);

/** Check-ins between two dates, both inclusive. */
export const checkInsBetween = (data: DormData, from: ISODate, to: ISODate): number => checkInsIn(data, from, to).length;

export interface SourceShare {
  source: BookingSource;
  count: number;
  share: number;
}

/** Where the residents who moved in during the window came from, largest first. */
export function sourceMix(data: DormData, from: ISODate, to: ISODate): SourceShare[] {
  const stays = checkInsIn(data, from, to);
  const counts = new Map<BookingSource, number>();
  for (const s of stays) counts.set(s.source, (counts.get(s.source) ?? 0) + 1);
  return [...counts.entries()]
    .map(([source, count]) => ({ source, count, share: count / stays.length }))
    .sort((a, b) => b.count - a.count || a.source.localeCompare(b.source));
}

export type AgingBucket = "0-30" | "31-60" | "60+";
export const AGING_BUCKETS: readonly AgingBucket[] = ["0-30", "31-60", "60+"];

const bucketOf = (days: number): AgingBucket => (days <= 30 ? "0-30" : days <= 60 ? "31-60" : "60+");

/** Debt split by how long it has been overdue. The order is fixed, not ranked. */
export function debtAging(data: DormData, today: ISODate): { bucket: AgingBucket; amount: number; count: number }[] {
  const byStay = groupPaymentsByStay(data.payments);
  const acc = new Map(AGING_BUCKETS.map((b) => [b, { amount: 0, count: 0 }]));
  for (const s of data.stays) {
    const a = computeAccount(s, byStay.get(s.id) ?? [], today);
    if (a.debt <= 0) continue;
    const slot = acc.get(bucketOf(a.overdueDays));
    if (!slot) continue;
    slot.amount += a.debt;
    slot.count += 1;
  }
  return AGING_BUCKETS.map((bucket) => ({ bucket, ...(acc.get(bucket) ?? { amount: 0, count: 0 }) }));
}
