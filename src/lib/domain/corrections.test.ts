import { describe, expect, it } from "vitest";
import { seed } from "@/lib/mock/seed";
import { computeAccount } from "./billing";
import { moveResident } from "./actions";
import { canVoid, updateResident, voidPayment, withoutVoided } from "./corrections";
import { buildIndex } from "./selectors";

const TODAY = "2026-11-29";
const data = seed(TODAY);
const ctx = { today: TODAY, now: `${TODAY}T10:00:00`, id: () => "x", actor: "Айгерим" };
const living = data.stays.find((s) => !s.endedAt)!;
const resident = data.residents.find((r) => r.id === living.residentId)!;
const other = resident.gender === "m" ? "f" : "m";

describe("updateResident", () => {
  it("cleans and saves name, phone and IIN without touching anything else", () => {
    const next = updateResident(data, { residentId: resident.id, fullName: "  Новое   Имя ", phone: "8 701 111 22 33", iin: "990101300123", gender: resident.gender });
    expect(next.residents.find((r) => r.id === resident.id)).toMatchObject({ fullName: "Новое Имя", phone: "+7 701 111 22 33", iin: "990101300123" });
    expect(next.stays).toBe(data.stays);
    expect(data.residents.find((r) => r.id === resident.id)?.fullName).toBe(resident.fullName);
  });

  it("refuses a bad phone or IIN and a gender that does not fit the flat", () => {
    const base = { residentId: resident.id, fullName: resident.fullName, phone: resident.phone, iin: null, gender: resident.gender };
    expect(() => updateResident(data, { ...base, phone: "123" })).toThrow("Неверный номер телефона");
    expect(() => updateResident(data, { ...base, iin: "12" })).toThrow("ИИН — 12 цифр");
    expect(() => updateResident(data, { ...base, gender: other })).toThrow(/^Квартира/);
  });
});

describe("voidPayment", () => {
  const paid = data.payments.find((p) => p.method !== "internal" && p.kind === "payment" && p.date < TODAY)!;

  it("keeps the payment for the record and leaves it out of the sums", () => {
    const stay = data.stays.find((s) => s.id === paid.stayId)!;
    const before = computeAccount(stay, data.payments, TODAY).paid;
    const next = voidPayment(data, { paymentId: paid.id, reason: " ошиблись  суммой " }, ctx, true);
    expect(next.payments.find((p) => p.id === paid.id)).toMatchObject({ voidedAt: TODAY, voidedBy: "Айгерим", voidReason: "ошиблись суммой" });
    expect(computeAccount(stay, withoutVoided(next).payments, TODAY).paid).toBe(before - paid.amount);
    expect(() => buildIndex(withoutVoided(next), TODAY)).not.toThrow();
  });

  it("an admin cancels only today's payments; nobody cancels an automatic transfer or twice", () => {
    expect(() => voidPayment(data, { paymentId: paid.id, reason: "ошибка" }, ctx, false)).toThrow("только владелец");
    expect(() => voidPayment(data, { paymentId: paid.id, reason: " " }, ctx, true)).toThrow("Укажите причину");
    const transfer = { ...paid, id: "t1", method: "internal" as const };
    const withTransfer = { ...data, payments: [...data.payments, transfer] };
    expect(() => voidPayment(withTransfer, { paymentId: "t1", reason: "ошибка" }, ctx, true)).toThrow("Перенос между местами");
    const once = voidPayment(data, { paymentId: paid.id, reason: "ошибка" }, ctx, true);
    expect(() => voidPayment(once, { paymentId: paid.id, reason: "ошибка" }, ctx, true)).toThrow("уже отменена");
    expect(canVoid(paid, false, TODAY)).toBe(false);
    expect(canVoid({ ...paid, date: TODAY }, false, TODAY)).toBe(true);
    expect(canVoid(transfer, true, TODAY)).toBe(false);
  });
});

describe("voidPayment after the money moved on", () => {
  it("refuses a payment whose advance was carried to another bed", () => {
    const stay = data.stays.find((s) => !s.endedAt)!;
    const withPay = { ...data, payments: [...data.payments, { id: "p-today", stayId: stay.id, residentId: stay.residentId, amount: 500_000, method: "kaspi" as const, kind: "payment" as const, date: TODAY, note: null }] };
    const resident = data.residents.find((r) => r.id === stay.residentId)!;
    const target = data.beds.find((b) => {
      const room = data.rooms.find((r) => r.id === b.roomId)!;
      const apt = data.apartments.find((a) => a.id === room.apartmentId)!;
      return apt.gender === resident.gender && b.id !== stay.bedId && !data.stays.some((s) => s.bedId === b.id && !s.endedAt) && !data.bookings.some((k) => k.bedId === b.id) && !data.blocks.some((k) => k.bedId === b.id);
    })!;
    const moved = moveResident(withPay, { stayId: stay.id, toBedId: target.id }, { ...ctx, id: (() => { let n = 0; return () => `m${++n}`; })() });
    expect(() => voidPayment(moved, { paymentId: "p-today", reason: "ошибка" }, ctx, true)).toThrow("уже перенесли или вернули");
  });
});
