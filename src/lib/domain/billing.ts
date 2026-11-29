import type { ISODate, Payment, Stay } from "@/lib/types";
import { addMonthsISO, daysBetween, minISO } from "./dates";

/** Hard stop so a corrupted check-in date can never spin forever. */
const MAX_PERIODS = 600;

export interface Account {
  /** Payments minus refunds. */
  paid: number;
  /** Monthly periods that have started and are chargeable. */
  periodsDue: number;
  due: number;
  debt: number;
  /** Money paid beyond what is due today. */
  advance: number;
  /** The date up to which the resident has paid. */
  paidUntil: ISODate;
  overdueDays: number;
  nextDueDate: ISODate;
}

/**
 * Billing rule: rent is charged per month, in advance, anchored to the
 * check-in day. A month is due once it has started, unless it starts on or
 * after the stay's end (planned check-out or actual eviction).
 */
export function countPeriodsDue(stay: Stay, today: ISODate): number {
  const end = minISO(stay.checkOut, stay.endedAt);
  let n = 0;
  while (n < MAX_PERIODS) {
    const start = addMonthsISO(stay.checkIn, n);
    if (start > today || (end !== null && start >= end)) break;
    n += 1;
  }
  return n;
}

/** Payments minus refunds; a cancelled payment (entered by mistake) counts for nothing. */
export function paidTotal(stayId: string, payments: readonly Payment[]): number {
  return payments
    .filter((p) => p.stayId === stayId && !p.voidedAt)
    .reduce((sum, p) => sum + (p.kind === "refund" ? -p.amount : p.amount), 0);
}

/** Pre-group once when computing many accounts: avoids O(stays × payments). */
export function groupPaymentsByStay(payments: readonly Payment[]): Map<string, Payment[]> {
  const map = new Map<string, Payment[]>();
  for (const p of payments) {
    const list = map.get(p.stayId);
    if (list) list.push(p);
    else map.set(p.stayId, [p]);
  }
  return map;
}

export function computeAccount(stay: Stay, payments: readonly Payment[], today: ISODate): Account {
  const paid = paidTotal(stay.id, payments);
  const periodsDue = countPeriodsDue(stay, today);
  const due = periodsDue * stay.monthlyPrice;
  const debt = Math.max(0, due - paid);
  const paidMonths = stay.monthlyPrice > 0 ? Math.floor(Math.max(0, paid) / stay.monthlyPrice) : 0;
  const paidUntil = addMonthsISO(stay.checkIn, paidMonths);

  return {
    paid,
    periodsDue,
    due,
    debt,
    advance: Math.max(0, paid - due),
    paidUntil,
    overdueDays: debt > 0 ? Math.max(0, daysBetween(paidUntil, today)) : 0,
    nextDueDate: paidUntil,
  };
}

export type PeriodStatus = "paid" | "partial" | "due" | "upcoming";

export interface Period {
  start: ISODate;
  status: PeriodStatus;
  /** How much of this month's price is covered by payments. */
  covered: number;
}

/**
 * Month-by-month view of a stay: past months are paid / partial / due,
 * plus `ahead` upcoming months (stopping at the stay's end).
 */
export function paymentSchedule(stay: Stay, payments: readonly Payment[], today: ISODate, ahead = 2): Period[] {
  const end = minISO(stay.checkOut, stay.endedAt);
  const dueCount = countPeriodsDue(stay, today);
  let left = Math.max(0, paidTotal(stay.id, payments));
  const out: Period[] = [];
  for (let n = 0; n < Math.min(dueCount + ahead, MAX_PERIODS); n++) {
    const start = addMonthsISO(stay.checkIn, n);
    if (end !== null && start >= end) break;
    const covered = Math.min(left, stay.monthlyPrice);
    left -= covered;
    const isPast = n < dueCount;
    const status: PeriodStatus =
      covered >= stay.monthlyPrice ? "paid" : covered > 0 ? "partial" : isPast ? "due" : "upcoming";
    out.push({ start, status, covered });
  }
  return out;
}
