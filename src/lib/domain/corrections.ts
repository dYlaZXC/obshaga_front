/**
 * Fixing mistakes: a resident's details, a payment entered by mistake.
 * Django (dorms/actions.py) applies the same rules.
 */
import type { DormData, Gender, Payment } from "@/lib/types";
import { type ActionContext, assertGender, cleanGuest, fail, IIN_RE, requireBed } from "./guards";

export const VOID_REASON_MIN = 3;
const REASON_MAX = 200;

export interface ResidentEdit {
  residentId: string;
  fullName: string;
  phone: string;
  iin: string | null;
  gender: Gender;
}

/** Name, phone, IIN and gender. A new gender must match the flat the resident lives in now. */
export function updateResident(data: DormData, input: ResidentEdit): DormData {
  const resident = data.residents.find((r) => r.id === input.residentId) ?? fail("Жилец не найден");
  const guest = cleanGuest(input);
  const iin = input.iin?.trim() || null;
  if (iin && !IIN_RE.test(iin)) fail("ИИН — 12 цифр");
  if (guest.gender !== resident.gender) {
    const active = data.stays.find((s) => s.residentId === resident.id && !s.endedAt);
    if (active) assertGender(requireBed(data, active.bedId).apartment, guest.gender);
  }
  const next = { ...resident, ...guest, iin };
  return { ...data, residents: data.residents.map((r) => (r.id === resident.id ? next : r)) };
}

export const isVoided = (p: Payment): boolean => Boolean(p.voidedAt);

/** Who may cancel this payment: never an automatic transfer; an admin only today's. */
export function canVoid(p: Payment, isOwner: boolean, today: string): boolean {
  return !isVoided(p) && p.method !== "internal" && (isOwner || p.date === today);
}

/** Cancels a payment entered by mistake. It stays in the history, out of every sum. */
export function voidPayment(data: DormData, input: { paymentId: string; reason: string }, ctx: ActionContext, isOwner: boolean): DormData {
  const payment = data.payments.find((p) => p.id === input.paymentId) ?? fail("Оплата не найдена");
  if (isVoided(payment)) fail("Оплата уже отменена");
  if (payment.method === "internal") fail("Перенос между местами отменить нельзя: его сделала система при переселении");
  if (!isOwner && payment.date !== ctx.today) fail("Оплату прошлых дней может отменить только владелец");
  // its advance may already sit on another bed or be back in the resident's pocket
  const movedOn = data.payments.some((p) => p.stayId === payment.stayId && p.id !== payment.id && !isVoided(p) && p.date >= payment.date && (p.method === "internal" || p.kind === "refund"));
  if (payment.kind === "payment" && movedOn) fail("После этой оплаты деньги уже перенесли или вернули — отменить её нельзя");
  const reason = input.reason.trim().replace(/\s+/g, " ").slice(0, REASON_MAX);
  if (reason.length < VOID_REASON_MIN) fail("Укажите причину отмены");
  const voided: Payment = { ...payment, voidedAt: ctx.today, voidedBy: ctx.actor, voidReason: reason };
  return { ...data, payments: data.payments.map((p) => (p.id === payment.id ? voided : p)) };
}

/** Data as every sum must see it: cancelled payments left out. */
export function withoutVoided(data: DormData): DormData {
  return data.payments.some(isVoided) ? { ...data, payments: data.payments.filter((p) => !isVoided(p)) } : data;
}
