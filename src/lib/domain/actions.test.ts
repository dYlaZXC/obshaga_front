import { beforeEach, describe, expect, it } from "vitest";
import type { DormData } from "@/lib/types";
import {
  acceptPayment,
  bookBed,
  cancelBooking,
  checkIn,
  DomainError,
  evict,
  extendStay,
  markChatRead,
  moveResident,
  addBlock,
  endBlock,
  setCleaning,
  sendMessage,
  type ActionContext,
} from "./actions";
import { computeAccount } from "./billing";

const TODAY = "2026-11-28";
/** Earlier than TODAY so that one month has already been charged. */
const CHECK_IN = "2026-11-10";

function fixture(): DormData {
  return {
    version: 2,
    seededAt: TODAY,
    properties: [{ id: "p", name: "Общежитие", city: "Алматы" }],
    buildings: [{ id: "A", propertyId: "p", name: "Корпус 1", short: "К1", floors: 2, entrances: 1, aptsPerFloor: 1, address: "" }],
    apartments: [
      { id: "a1", buildingId: "A", entrance: 1, floor: 2, number: 1, gender: "f" },
      { id: "a2", buildingId: "A", entrance: 1, floor: 3, number: 2, gender: "f" },
    ],
    rooms: [
      { id: "r1", apartmentId: "a1", index: 1, capacity: 2, price: 55_000 },
      { id: "r2", apartmentId: "a2", index: 1, capacity: 3, price: 45_000 },
    ],
    beds: [
      { id: "b1", roomId: "r1", index: 1 },
      { id: "b2", roomId: "r1", index: 2 },
      { id: "b3", roomId: "r2", index: 1 },
    ],
    residents: [],
    stays: [],
    bookings: [],
    payments: [],
    chats: [],
    blocks: [],
    cleaning: [], inventory: [],
  };
}

let seq = 0;
const ctx: ActionContext = { today: TODAY, now: `${TODAY}T10:00:00`, id: () => `id${++seq}`, actor: "Тест" };

const guest = { fullName: "Айгерим Садыкова", phone: "+7 701 123 45 67", gender: "f" as const, iin: null };

function withResident(data = fixture()) {
  return checkIn(data, { ...guest, bedId: "b1", checkIn: CHECK_IN, checkOut: null, monthlyPrice: 55_000, payment: null, source: "walk_in" as const, bookingId: null }, ctx);
}

beforeEach(() => {
  seq = 0;
});

describe("checkIn", () => {
  it("creates a resident and an open stay on the bed", () => {
    const next = withResident();
    expect(next.residents).toHaveLength(1);
    expect(next.stays[0]).toMatchObject({ bedId: "b1", checkIn: CHECK_IN, endedAt: null });
  });

  it("records the first payment when one is given", () => {
    const next = checkIn(
      fixture(),
      { ...guest, bedId: "b1", checkIn: TODAY, checkOut: null, monthlyPrice: 55_000, payment: { amount: 55_000, method: "cash" }, source: "walk_in" as const, bookingId: null },
      ctx,
    );
    expect(next.payments).toHaveLength(1);
    expect(computeAccount(next.stays[0], next.payments, TODAY).debt).toBe(0);
  });

  it("does not mutate the input data", () => {
    const data = fixture();
    const snapshot = JSON.stringify(data);
    withResident(data);
    expect(JSON.stringify(data)).toBe(snapshot);
  });

  it("consumes only the booking it checks in, and refuses a bed booked by someone else", () => {
    const booked = bookBed(fixture(), { ...guest, bedId: "b1", from: TODAY, until: "2026-12-28", monthlyPrice: 55_000, source: "whatsapp" }, ctx);
    const bookingId = booked.bookings[0].id;
    const base = { ...guest, bedId: "b1", checkIn: TODAY, checkOut: "2026-12-28", monthlyPrice: 55_000, payment: null, source: "whatsapp" as const };
    expect(() => checkIn(booked, { ...base, bookingId: null }, ctx)).toThrow(/Пересекается с бронью/);
    expect(checkIn(booked, { ...base, bookingId }, ctx).bookings).toHaveLength(0);
  });

  it("rejects an occupied bed", () => {
    expect(() => withResident(withResident())).toThrow(DomainError);
  });

  it("rejects a resident of the wrong gender for the apartment", () => {
    expect(() =>
      checkIn(fixture(), { ...guest, gender: "m", bedId: "b1", checkIn: TODAY, checkOut: null, monthlyPrice: 1, payment: null, source: "walk_in" as const, bookingId: null }, ctx),
    ).toThrow(/женская/);
  });

  it("rejects an empty name and a bad phone", () => {
    const base = { ...guest, bedId: "b1", checkIn: TODAY, checkOut: null, monthlyPrice: 1, payment: null, source: "walk_in" as const, bookingId: null };
    expect(() => checkIn(fixture(), { ...base, fullName: "  " }, ctx)).toThrow(DomainError);
    expect(() => checkIn(fixture(), { ...base, phone: "123" }, ctx)).toThrow(DomainError);
  });

  it("rejects a check-out before check-in", () => {
    expect(() =>
      checkIn(fixture(), { ...guest, bedId: "b1", checkIn: TODAY, checkOut: "2026-11-01", monthlyPrice: 1, payment: null, source: "walk_in" as const, bookingId: null }, ctx),
    ).toThrow(DomainError);
  });
});

describe("bookings", () => {
  it("books a free bed and cancels it", () => {
    const booked = bookBed(fixture(), { ...guest, bedId: "b2", from: "2026-12-01", until: null, monthlyPrice: 55_000, source: "whatsapp" }, ctx);
    expect(booked.bookings).toHaveLength(1);
    expect(cancelBooking(booked, booked.bookings[0].id).bookings).toHaveLength(0);
  });

  it("refuses to double-book", () => {
    const booked = bookBed(fixture(), { ...guest, bedId: "b2", from: TODAY, until: null, monthlyPrice: 1, source: "whatsapp" }, ctx);
    expect(() => bookBed(booked, { ...guest, bedId: "b2", from: TODAY, until: null, monthlyPrice: 1, source: "whatsapp" }, ctx)).toThrow(DomainError);
  });
});

describe("acceptPayment", () => {
  it("adds a payment to the stay", () => {
    const data = withResident();
    const next = acceptPayment(data, { stayId: data.stays[0].id, amount: 55_000, method: "kaspi", note: null }, ctx);
    expect(next.payments[0]).toMatchObject({ amount: 55_000, kind: "payment", date: TODAY });
  });

  it("rejects non-positive or fractional amounts", () => {
    const data = withResident();
    const stayId = data.stays[0].id;
    expect(() => acceptPayment(data, { stayId, amount: 0, method: "cash", note: null }, ctx)).toThrow(DomainError);
    expect(() => acceptPayment(data, { stayId, amount: 10.5, method: "cash", note: null }, ctx)).toThrow(DomainError);
  });

  it("rejects an unknown stay", () => {
    expect(() => acceptPayment(fixture(), { stayId: "nope", amount: 1, method: "cash", note: null }, ctx)).toThrow(DomainError);
  });
});

describe("extendStay", () => {
  it("sets a new check-out date", () => {
    const data = withResident();
    const next = extendStay(data, { stayId: data.stays[0].id, checkOut: "2027-03-01" }, ctx);
    expect(next.stays[0].checkOut).toBe("2027-03-01");
  });

  it("rejects a date before check-in", () => {
    const data = withResident();
    expect(() => extendStay(data, { stayId: data.stays[0].id, checkOut: "2026-01-01" }, ctx)).toThrow(DomainError);
  });
});

describe("moveResident", () => {
  it("ends the old stay and opens one on the new bed at the new price", () => {
    const data = withResident();
    const next = moveResident(data, { stayId: data.stays[0].id, toBedId: "b3" }, ctx);
    const [oldStay, newStay] = next.stays;
    expect(oldStay.endedAt).toBe(TODAY);
    expect(newStay).toMatchObject({ bedId: "b3", monthlyPrice: 45_000, endedAt: null });
  });

  it("carries the unused advance over to the new stay", () => {
    let data = withResident();
    data = acceptPayment(data, { stayId: data.stays[0].id, amount: 110_000, method: "cash", note: null }, ctx);
    const next = moveResident(data, { stayId: data.stays[0].id, toBedId: "b3" }, ctx);
    const [oldStay, newStay] = next.stays;
    expect(computeAccount(oldStay, next.payments, TODAY).advance).toBe(0);
    expect(computeAccount(newStay, next.payments, TODAY).paid).toBe(55_000);
  });

  it("refuses an occupied target bed", () => {
    let data = withResident();
    data = checkIn(data, { ...guest, bedId: "b3", checkIn: TODAY, checkOut: null, monthlyPrice: 1, payment: null, source: "walk_in" as const, bookingId: null }, ctx);
    expect(() => moveResident(data, { stayId: data.stays[0].id, toBedId: "b3" }, ctx)).toThrow(DomainError);
  });
});

describe("evict", () => {
  it("ends the stay and frees the bed", () => {
    const data = withResident();
    const next = evict(data, { stayId: data.stays[0].id, refundAdvance: false, method: "cash" }, ctx);
    expect(next.stays[0]).toMatchObject({ endedAt: TODAY, checkOut: TODAY });
  });

  it("refunds the advance when asked", () => {
    let data = withResident();
    data = acceptPayment(data, { stayId: data.stays[0].id, amount: 80_000, method: "cash", note: null }, ctx);
    const next = evict(data, { stayId: data.stays[0].id, refundAdvance: true, method: "kaspi" }, ctx);
    const refund = next.payments.find((p) => p.kind === "refund");
    expect(refund).toMatchObject({ amount: 25_000, method: "kaspi" });
  });

  it("refuses to evict twice", () => {
    const data = withResident();
    const once = evict(data, { stayId: data.stays[0].id, refundAdvance: false, method: "cash" }, ctx);
    expect(() => evict(once, { stayId: data.stays[0].id, refundAdvance: false, method: "cash" }, ctx)).toThrow(DomainError);
  });
});

describe("chats", () => {
  it("appends an outgoing message and creates the chat when missing", () => {
    const data = withResident();
    const rid = data.residents[0].id;
    const next = sendMessage(data, { residentId: rid, text: " Здравствуйте! " }, ctx);
    expect(next.chats[0].messages[0]).toMatchObject({ from: "us", text: "Здравствуйте!" });
  });

  it("rejects an empty message", () => {
    const data = withResident();
    expect(() => sendMessage(data, { residentId: data.residents[0].id, text: "   " }, ctx)).toThrow(DomainError);
  });

  it("clears the unread counter", () => {
    const data = { ...withResident(), chats: [{ residentId: "x", unread: 3, messages: [] }] };
    expect(markChatRead(data, "x").chats[0].unread).toBe(0);
  });
});

describe("review fixes", () => {
  it("evicting after a missed check-out does not bill months after the planned date", () => {
    let data = checkIn(fixture(), { ...guest, bedId: "b1", checkIn: "2026-09-01", checkOut: "2026-11-01", monthlyPrice: 55_000, payment: null, source: "walk_in" as const, bookingId: null }, ctx);
    const before = computeAccount(data.stays[0], data.payments, TODAY);
    data = evict(data, { stayId: data.stays[0].id, refundAdvance: false, method: "cash" }, ctx);
    const after = computeAccount(data.stays[0], data.payments, TODAY);
    expect(after.periodsDue).toBe(before.periodsDue);
    expect(data.stays[0].checkOut).toBe("2026-11-01");
  });

  it("pays off debt left on an ended stay before crediting the active one", () => {
    let data = withResident();
    data = moveResident(data, { stayId: data.stays[0].id, toBedId: "b3" }, ctx);
    const [oldStay, newStay] = data.stays;
    expect(computeAccount(oldStay, data.payments, TODAY).debt).toBe(55_000);

    data = acceptPayment(data, { stayId: newStay.id, amount: 100_000, method: "kaspi", note: null }, ctx);
    expect(computeAccount(oldStay, data.payments, TODAY).debt).toBe(0);
    expect(computeAccount(newStay, data.payments, TODAY).paid).toBe(45_000);
  });

  it.each(["", "2026-13-01", "28.11.2026"])("rejects an invalid check-in date %j", (bad) => {
    expect(() =>
      checkIn(fixture(), { ...guest, bedId: "b1", checkIn: bad, checkOut: null, monthlyPrice: 1, payment: null, source: "walk_in" as const, bookingId: null }, ctx),
    ).toThrow(/Неверная дата/);
  });

  it("rejects an invalid booking date and an empty check-out on extend", () => {
    expect(() => bookBed(fixture(), { ...guest, bedId: "b2", from: "", until: null, monthlyPrice: 1, source: "whatsapp" }, ctx)).toThrow(/Неверная дата/);
    const data = withResident();
    expect(() => extendStay(data, { stayId: data.stays[0].id, checkOut: "" }, ctx)).toThrow(/Неверная дата/);
  });
});

describe("periods are re-checked on every save", () => {
  const later = (d: DormData) => bookBed(d, { ...guest, bedId: "b2", from: "2026-12-20", until: "2027-01-20", monthlyPrice: 55_000, source: "phone" }, ctx);

  it("allows back-to-back bookings and refuses overlapping ones", () => {
    const one = later(fixture());
    const two = bookBed(one, { ...guest, bedId: "b2", from: "2026-12-01", until: "2026-12-20", monthlyPrice: 1, source: "website" }, ctx);
    expect(two.bookings).toHaveLength(2);
    expect(() => bookBed(one, { ...guest, bedId: "b2", from: "2026-12-10", until: "2026-12-21", monthlyPrice: 1, source: "website" }, ctx)).toThrow(/Пересекается с бронью/);
  });

  it("refuses an open-ended check-in that would run into a future booking", () => {
    const d = later(fixture());
    const base = { ...guest, bedId: "b2", checkIn: TODAY, monthlyPrice: 1, payment: null, source: "walk_in" as const, bookingId: null };
    expect(() => checkIn(d, { ...base, checkOut: null }, ctx)).toThrow(/Пересекается/);
    expect(checkIn(d, { ...base, checkOut: "2026-12-20" }, ctx).stays).toHaveLength(1);
  });

  it("refuses extending a stay into the next booking", () => {
    let d = later(fixture());
    d = checkIn(d, { ...guest, bedId: "b2", checkIn: TODAY, checkOut: "2026-12-15", monthlyPrice: 1, payment: null, source: "walk_in", bookingId: null }, ctx);
    const stayId = d.stays[0].id;
    expect(() => extendStay(d, { stayId, checkOut: "2026-12-25" }, ctx)).toThrow(/Пересекается с бронью/);
    expect(extendStay(d, { stayId, checkOut: "2026-12-20" }, ctx).stays[0].checkOut).toBe("2026-12-20");
  });

  it("refuses moving a resident onto a bed booked for their period", () => {
    let d = withResident();
    d = bookBed(d, { ...guest, bedId: "b3", from: "2026-12-01", until: null, monthlyPrice: 1, source: "phone" }, ctx);
    expect(() => moveResident(d, { stayId: d.stays[0].id, toBedId: "b3" }, ctx)).toThrow(/Пересекается/);
  });

  it("records the source and who entered it", () => {
    const d = later(fixture());
    expect(d.bookings[0]).toMatchObject({ source: "phone", createdBy: "Тест", from: "2026-12-20", until: "2027-01-20" });
  });
});

describe("housekeeping and blocks", () => {
  it("marks a bed dirty when its resident leaves or moves", () => {
    let d = withResident();
    const bedId = d.stays[0].bedId;
    d = evict(d, { stayId: d.stays[0].id, refundAdvance: false, method: "cash" }, ctx);
    expect(d.cleaning).toEqual([{ bedId, since: ctx.now, by: "Выезд · Тест" }]);
    expect(setCleaning(d, { bedId, isDirty: false }, ctx).cleaning).toHaveLength(0);
  });

  it("blocks a free bed for a period and keeps bookings out of it", () => {
    const d = addBlock(fixture(), { bedId: "b2", from: TODAY, until: "2026-12-05", reason: "repair", note: "Сломана кровать" }, ctx);
    expect(d.blocks[0]).toMatchObject({ reason: "repair", createdBy: "Тест" });
    expect(() => bookBed(d, { ...guest, bedId: "b2", from: "2026-12-01", until: null, monthlyPrice: 1, source: "phone" }, ctx)).toThrow(/заблокировано/);
    expect(bookBed(d, { ...guest, bedId: "b2", from: "2026-12-05", until: null, monthlyPrice: 1, source: "phone" }, ctx).bookings).toHaveLength(1);
  });

  it("refuses to block a bed with a resident on it", () => {
    expect(() => addBlock(withResident(), { bedId: "b1", from: TODAY, until: null, reason: "repair", note: null }, ctx)).toThrow(/занято/);
  });

  it("needs a note for 'other' and rejects a start in the past", () => {
    expect(() => addBlock(fixture(), { bedId: "b2", from: TODAY, until: null, reason: "other", note: " " }, ctx)).toThrow(/причину/);
    expect(() => addBlock(fixture(), { bedId: "b2", from: "2026-01-01", until: null, reason: "repair", note: null }, ctx)).toThrow(/прошлом/);
  });

  it("ends a running block today and deletes a future one", () => {
    const running = { id: "x", bedId: "b2", from: "2026-11-01", until: null, reason: "repair" as const, note: null, createdBy: "t", createdAt: "2026-11-01" };
    const future = { ...running, id: "y", from: "2026-12-10" };
    const d = { ...fixture(), blocks: [running, future] };
    expect(endBlock(d, "x", ctx).blocks.find((b) => b.id === "x")?.until).toBe(TODAY);
    expect(endBlock(d, "y", ctx).blocks.some((b) => b.id === "y")).toBe(false);
  });
});

describe("review: no future check-ins", () => {
  it("refuses a check-in dated after today — that is a booking", () => {
    expect(() =>
      checkIn(fixture(), { ...guest, bedId: "b2", checkIn: "2026-12-05", checkOut: null, monthlyPrice: 1, payment: null, source: "walk_in", bookingId: null }, ctx),
    ).toThrow(/бронь/i);
  });
});
