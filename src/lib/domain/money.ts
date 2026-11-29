import { endOfMonth, startOfMonth, subMonths } from "date-fns";
import type { DormData, ISODate, Payment } from "@/lib/types";
import { computeAccount, groupPaymentsByStay } from "./billing";
import { addDaysISO, fromISO, toISO } from "./dates";

export interface MoneySummary {
  received: number;
  /** Received over the same number of days last month, for the trend. */
  receivedPrev: number;
  refunds: number;
  expected: number;
  debt: number;
  advance: number;
  advanceCount: number;
  daily: { date: ISODate; amount: number }[];
}

/** Real money only: transfers between stays are bookkeeping, not cash. */
const isCash = (p: Payment): boolean => p.method !== "internal" && !p.voidedAt;

function sumBetween(payments: readonly Payment[], kind: Payment["kind"], from: ISODate, to: ISODate): number {
  return payments
    .filter((p) => p.kind === kind && isCash(p) && p.date >= from && p.date <= to)
    .reduce((s, p) => s + p.amount, 0);
}

export function moneySummary(data: DormData, today: ISODate, days = 30): MoneySummary {
  const t = fromISO(today);
  const monthStart = toISO(startOfMonth(t));
  const monthEnd = toISO(endOfMonth(t));
  const prevStart = toISO(startOfMonth(subMonths(t, 1)));
  const prevSameDay = toISO(subMonths(t, 1));

  let expected = 0;
  let debt = 0;
  let advance = 0;
  let advanceCount = 0;
  const byStay = groupPaymentsByStay(data.payments);
  for (const stay of data.stays) {
    const own = byStay.get(stay.id) ?? [];
    const now = computeAccount(stay, own, today);
    debt += now.debt;
    if (stay.endedAt) continue;
    advance += now.advance;
    if (now.advance > 0) advanceCount += 1;
    expected += Math.max(0, computeAccount(stay, own, monthEnd).debt - now.debt);
  }

  const daily = Array.from({ length: days }, (_, i) => {
    const date = addDaysISO(today, i - days + 1);
    return { date, amount: sumBetween(data.payments, "payment", date, date) };
  });

  return {
    received: sumBetween(data.payments, "payment", monthStart, today),
    receivedPrev: sumBetween(data.payments, "payment", prevStart, prevSameDay),
    refunds: sumBetween(data.payments, "refund", monthStart, today),
    expected,
    debt,
    advance,
    advanceCount,
    daily,
  };
}

export const cashPayments = (data: DormData): Payment[] =>
  data.payments.filter(isCash).sort((a, b) => b.date.localeCompare(a.date));
