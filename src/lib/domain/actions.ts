/**
 * Pure state transitions over `DormData`. Each returns a new object and never
 * mutates its input. The Django service layer will implement the same rules;
 * until then these run against the local mock store.
 */
import type { Booking, BookingSource, DormData, ISODate, Payment, PaymentMethod, Stay } from "@/lib/types";
import { computeAccount } from "./billing";
import { minISO } from "./dates";
import {
  type ActionContext,
  assertAmount,
  assertGender,
  assertPeriod,
  assertPeriodFree,
  assertPrice,
  cleanGuest,
  fail,
  type GuestInput,
  IIN_RE,
  makePayment,
  requireActiveStay,
  requireBed,
  requireStay,
} from "./guards";

export { DomainError, type ActionContext } from "./guards";
export { addBlock, endBlock, setCleaning } from "./bed-actions";

export interface CheckInInput extends GuestInput {
  bedId: string;
  iin: string | null;
  checkIn: ISODate;
  checkOut: ISODate | null;
  monthlyPrice: number;
  payment: { amount: number; method: PaymentMethod } | null;
  source: BookingSource;
  /** Checking in the guest of this booking: it is consumed, other bookings stay. */
  bookingId: string | null;
}

export interface BookInput extends GuestInput {
  bedId: string;
  from: ISODate;
  until: ISODate | null;
  monthlyPrice: number;
  source: BookingSource;
}

export function checkIn(data: DormData, input: CheckInInput, ctx: ActionContext): DormData {
  const guest = cleanGuest(input);
  const { apartment } = requireBed(data, input.bedId);
  assertGender(apartment, guest.gender);
  assertPrice(input.monthlyPrice);
  const period = assertPeriod(input.checkIn, input.checkOut);
  // A future arrival is a booking; two "active" stays on one bed would break the index.
  if (input.checkIn > ctx.today) fail("Заселение в будущем — оформите бронь");
  if (input.iin && !IIN_RE.test(input.iin)) fail("ИИН — 12 цифр");
  if (input.payment) assertAmount(input.payment.amount);
  if (input.bookingId && !data.bookings.some((b) => b.id === input.bookingId && b.bedId === input.bedId)) fail("Бронь не найдена");
  assertPeriodFree(data, input.bedId, period, ctx.today, { bookingId: input.bookingId ?? undefined });

  const resident = { id: ctx.id(), ...guest, iin: input.iin || null, createdAt: ctx.today };
  const stay: Stay = {
    id: ctx.id(),
    residentId: resident.id,
    bedId: input.bedId,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    monthlyPrice: input.monthlyPrice,
    endedAt: null,
    source: input.source,
    createdBy: ctx.actor,
  };
  const payments = input.payment
    ? [...data.payments, makePayment(ctx, stay, { ...input.payment, kind: "payment", note: "При заселении" })]
    : data.payments;

  return {
    ...data,
    residents: [...data.residents, resident],
    stays: [...data.stays, stay],
    bookings: data.bookings.filter((b) => b.id !== input.bookingId),
    payments,
  };
}

export function bookBed(data: DormData, input: BookInput, ctx: ActionContext): DormData {
  const guest = cleanGuest(input);
  const { apartment } = requireBed(data, input.bedId);
  assertGender(apartment, guest.gender);
  assertPrice(input.monthlyPrice);
  const period = assertPeriod(input.from, input.until);
  if (input.from < ctx.today) fail("Дата брони в прошлом");
  assertPeriodFree(data, input.bedId, period, ctx.today);
  const booking: Booking = {
    id: ctx.id(),
    bedId: input.bedId,
    from: input.from,
    until: input.until,
    monthlyPrice: input.monthlyPrice,
    source: input.source,
    createdBy: ctx.actor,
    createdAt: ctx.today,
    ...guest,
  };
  return { ...data, bookings: [...data.bookings, booking] };
}

export function cancelBooking(data: DormData, bookingId: string): DormData {
  if (!data.bookings.some((b) => b.id === bookingId)) fail("Бронь не найдена");
  return { ...data, bookings: data.bookings.filter((b) => b.id !== bookingId) };
}

/**
 * Money goes to the oldest debt first: debt left on stays the resident has
 * moved out of is paid off before the active stay is credited.
 */
export function acceptPayment(
  data: DormData,
  input: { stayId: string; amount: number; method: PaymentMethod; note: string | null },
  ctx: ActionContext,
): DormData {
  assertAmount(input.amount);
  const stay = requireStay(data, input.stayId);
  const older = data.stays
    .filter((s) => s.residentId === stay.residentId && s.id !== stay.id && s.endedAt)
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn));

  let left = input.amount;
  const payments: Payment[] = [];
  for (const s of older) {
    const part = Math.min(left, computeAccount(s, data.payments, ctx.today).debt);
    if (part <= 0) continue;
    payments.push(makePayment(ctx, s, { amount: part, method: input.method, kind: "payment", note: "Погашение долга по прошлому месту" }));
    left -= part;
  }
  if (left > 0) payments.push(makePayment(ctx, stay, { amount: left, method: input.method, kind: "payment", note: input.note }));
  return { ...data, payments: [...data.payments, ...payments] };
}

/** Extending re-checks the new period: it must not run into the next booking or block. */
export function extendStay(data: DormData, input: { stayId: string; checkOut: ISODate | null }, ctx: ActionContext): DormData {
  const stay = requireActiveStay(data, input.stayId);
  const period = assertPeriod(stay.checkIn, input.checkOut);
  assertPeriodFree(data, stay.bedId, period, ctx.today, { stayId: stay.id });
  return { ...data, stays: data.stays.map((s) => (s.id === stay.id ? { ...s, checkOut: input.checkOut } : s)) };
}

export function moveResident(data: DormData, input: { stayId: string; toBedId: string }, ctx: ActionContext): DormData {
  const stay = requireActiveStay(data, input.stayId);
  const resident = data.residents.find((r) => r.id === stay.residentId) ?? fail("Жилец не найден");
  if (stay.bedId === input.toBedId) fail("Жилец уже на этом месте");
  const target = requireBed(data, input.toBedId);
  assertGender(target.apartment, resident.gender);
  // The planned check-out moves with the resident; an overdue one becomes open-ended.
  const checkOut = stay.checkOut && stay.checkOut > ctx.today ? stay.checkOut : null;
  assertPeriodFree(data, input.toBedId, { start: ctx.today, end: checkOut }, ctx.today);

  const ended: Stay = { ...stay, endedAt: ctx.today };
  const next: Stay = {
    ...stay,
    id: ctx.id(),
    bedId: input.toBedId,
    checkIn: ctx.today,
    checkOut,
    monthlyPrice: target.price,
    endedAt: null,
    createdBy: ctx.actor,
  };

  const { advance } = computeAccount(ended, data.payments, ctx.today);
  const carry = advance > 0
    ? [
        makePayment(ctx, ended, { amount: advance, method: "internal", kind: "refund", note: "Перенос при переселении" }),
        makePayment(ctx, next, { amount: advance, method: "internal", kind: "payment", note: "Перенос при переселении" }),
      ]
    : [];

  return {
    ...data,
    stays: [...data.stays.map((s) => (s.id === stay.id ? ended : s)), next],
    payments: [...data.payments, ...carry],
    cleaning: markDirty(data, stay.bedId, ctx, "Переселение"),
  };
}

/** A vacated bed always needs cleaning before the next guest. */
function markDirty(data: DormData, bedId: string, ctx: ActionContext, why: string) {
  return [...data.cleaning.filter((c) => c.bedId !== bedId), { bedId, since: ctx.now, by: `${why} · ${ctx.actor}` }];
}

export function evict(
  data: DormData,
  input: { stayId: string; refundAdvance: boolean; method: PaymentMethod },
  ctx: ActionContext,
): DormData {
  const stay = requireActiveStay(data, input.stayId);
  // Keep an earlier planned check-out: evicting late must not bill months past it.
  const ended: Stay = { ...stay, endedAt: ctx.today, checkOut: minISO(stay.checkOut, ctx.today) };
  const { advance } = computeAccount(ended, data.payments, ctx.today);
  const refund = input.refundAdvance && advance > 0
    ? [makePayment(ctx, ended, { amount: advance, method: input.method, kind: "refund", note: "Возврат аванса при выезде" })]
    : [];
  return {
    ...data,
    stays: data.stays.map((s) => (s.id === stay.id ? ended : s)),
    payments: [...data.payments, ...refund],
    cleaning: markDirty(data, stay.bedId, ctx, "Выезд"),
  };
}

export function sendMessage(data: DormData, input: { residentId: string; text: string }, ctx: ActionContext): DormData {
  const text = input.text.trim();
  if (!text) fail("Пустое сообщение");
  if (!data.residents.some((r) => r.id === input.residentId)) fail("Жилец не найден");
  const message = { id: ctx.id(), from: "us" as const, text, at: ctx.now };
  const exists = data.chats.some((c) => c.residentId === input.residentId);
  const chats = exists
    ? data.chats.map((c) => (c.residentId === input.residentId ? { ...c, messages: [...c.messages, message] } : c))
    : [...data.chats, { residentId: input.residentId, unread: 0, messages: [message] }];
  return { ...data, chats };
}

export function markChatRead(data: DormData, residentId: string): DormData {
  return { ...data, chats: data.chats.map((c) => (c.residentId === residentId ? { ...c, unread: 0 } : c)) };
}
