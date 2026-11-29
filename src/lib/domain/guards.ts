/** Validation shared by all domain actions. Every failure is a user-facing DomainError. */
import type { Apartment, Bed, DormData, Gender, ISODate, Payment, Stay } from "@/lib/types";
import { conflictsFor, describeConflict, type Ignore, type Period } from "./availability";
import { isValidISO } from "./dates";
import { normalizePhone } from "./phone";

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export interface ActionContext {
  today: ISODate;
  /** Local datetime, used for chat timestamps and housekeeping marks. */
  now: string;
  id: () => string;
  /** Who performs the action — stored as "Внёс" / "Поставил" on records. */
  actor: string;
}

export interface GuestInput {
  fullName: string;
  phone: string;
  gender: Gender;
}

const GENDER_LABEL: Record<Gender, string> = { f: "женская", m: "мужская" };
export const IIN_RE = /^\d{12}$/;

export function fail(message: string): never {
  throw new DomainError(message);
}

export function requireStay(data: DormData, stayId: string): Stay {
  return data.stays.find((s) => s.id === stayId) ?? fail("Проживание не найдено");
}

export function requireActiveStay(data: DormData, stayId: string): Stay {
  const stay = requireStay(data, stayId);
  if (stay.endedAt) fail("Жилец уже выселен");
  return stay;
}

export function requireBed(data: DormData, bedId: string): { bed: Bed; apartment: Apartment; price: number } {
  const bed = data.beds.find((b) => b.id === bedId) ?? fail("Место не найдено");
  const room = data.rooms.find((r) => r.id === bed.roomId) ?? fail("Комната не найдена");
  const apartment = data.apartments.find((a) => a.id === room.apartmentId) ?? fail("Квартира не найдена");
  return { bed, apartment, price: room.price };
}

export function assertGender(apartment: Apartment, gender: Gender): void {
  if (apartment.gender !== gender) fail(`Квартира ${GENDER_LABEL[apartment.gender]}`);
}

/** Re-checks the whole period against every stay, booking and block on the bed. */
export function assertPeriodFree(data: DormData, bedId: string, period: Period, today: ISODate, ignore: Ignore = {}): void {
  const [first] = conflictsFor(data, bedId, period, today, ignore);
  if (first) fail(describeConflict(first, data));
}

export function assertDate(d: ISODate): void {
  if (!isValidISO(d)) fail("Неверная дата");
}

/** Validates [start, end) and returns it. */
export function assertPeriod(start: ISODate, end: ISODate | null): Period {
  assertDate(start);
  if (end !== null) {
    assertDate(end);
    if (end <= start) fail("Дата окончания раньше начала");
  }
  return { start, end };
}

export function cleanGuest(input: GuestInput): GuestInput {
  const fullName = input.fullName.trim().replace(/\s+/g, " ");
  if (fullName.length < 2) fail("Укажите имя и фамилию");
  const phone = normalizePhone(input.phone) ?? fail("Неверный номер телефона");
  return { fullName, phone, gender: input.gender };
}

export function assertAmount(amount: number): void {
  if (!Number.isInteger(amount) || amount <= 0) fail("Сумма должна быть целым числом больше нуля");
}

export function assertPrice(price: number): void {
  if (!Number.isInteger(price) || price < 0) fail("Неверная цена");
}

export function makePayment(ctx: ActionContext, stay: Stay, p: Omit<Payment, "id" | "stayId" | "residentId" | "date">): Payment {
  return { id: ctx.id(), stayId: stay.id, residentId: stay.residentId, date: ctx.today, ...p };
}
