/**
 * Deterministic demo data. Dates are relative to `today`, so the demo always
 * looks "live". Replaced by the Django API later — nothing else depends on it.
 */
import type { Apartment, Bed, Block, Property, Booking, BookingSource, Building, CleaningMark, DormData, Gender, ISODate, Payment, PaymentMethod, Resident, Room, Stay, InventoryItem } from "@/lib/types";
import { addDaysISO, addMonthsISO } from "@/lib/domain/dates";
import { buildChats } from "./chats";
import { FEMALE_FIRST, feminine, MALE_FIRST, SURNAMES } from "./names";
import { PRICE_BY_CAPACITY } from "./pricing";
import { createRng, type Rng } from "./prng";
import { kitFor } from "@/lib/domain/inventory";

export { PRICE_BY_CAPACITY };

/** Bump when the shape changes: older data in a browser is reseeded. */
export const DATA_VERSION = 5;

/** Working assumption for the demo: Сатпаева 12 and 14 are one dorm with two buildings. */
const PROPERTIES: Property[] = [
  { id: "sat", name: "Общежитие на Сатпаева", city: "Алматы" },
  { id: "abai", name: "Общежитие на Абая", city: "Алматы" },
  // A campus with many buildings, so the demo shows how the views scale.
  { id: "campus", name: "Студгородок «Алатау»", city: "Алматы" },
];

const BUILDINGS: Building[] = [
  { id: "A", propertyId: "sat", name: "Корпус 1", short: "К1", floors: 9, entrances: 3, aptsPerFloor: 3, address: "ул. Сатпаева, 12" },
  { id: "B", propertyId: "sat", name: "Корпус 2", short: "К2", floors: 12, entrances: 2, aptsPerFloor: 3, address: "ул. Сатпаева, 14" },
  { id: "C", propertyId: "abai", name: "Главное здание", short: "Аб", floors: 6, entrances: 2, aptsPerFloor: 3, address: "пр. Абая, 150" },
  { id: "D", propertyId: "campus", name: "Корпус 1", short: "С1", floors: 5, entrances: 2, aptsPerFloor: 2, address: "мкр. Алатау, 1" },
  { id: "E", propertyId: "campus", name: "Корпус 2", short: "С2", floors: 9, entrances: 1, aptsPerFloor: 2, address: "мкр. Алатау, 2" },
  { id: "F", propertyId: "campus", name: "Корпус 3", short: "С3", floors: 5, entrances: 2, aptsPerFloor: 2, address: "мкр. Алатау, 3" },
  { id: "G", propertyId: "campus", name: "Корпус 4", short: "С4", floors: 10, entrances: 1, aptsPerFloor: 2, address: "мкр. Алатау, 4" },
  { id: "H", propertyId: "campus", name: "Корпус 5", short: "С5", floors: 9, entrances: 2, aptsPerFloor: 2, address: "мкр. Алатау, 5" },
  { id: "I", propertyId: "campus", name: "Корпус 6", short: "С6", floors: 5, entrances: 1, aptsPerFloor: 3, address: "мкр. Алатау, 6" },
  { id: "J", propertyId: "campus", name: "Корпус 7", short: "С7", floors: 9, entrances: 1, aptsPerFloor: 2, address: "мкр. Алатау, 7" },
];

/** Who the demo admins are; in Django this is a staff ↔ property many-to-many. */
export const DEMO_ADMIN_ACCESS: string[] = ["sat"];
const ADMIN_OF: Record<string, string> = { sat: "Админ · Сатпаева", abai: "Админ · Абая", campus: "Админ · Алатау" };
const FIRST_FLOOR = 2; // ground floor is the lobby and staff rooms
const ROOM_LAYOUTS = [[2, 3, 4], [2, 3, 4], [2, 3, 5], [3, 3, 4], [2, 4, 5], [2, 3, 4]];

const OCCUPANCY = 0.86;
const DEBTOR_SHARE = 0.07;
const ADVANCE_SHARE = 0.12;
const LEAVING_SHARE = 0.06;
const BOOKED_SHARE = 0.25; // of free beds
const HISTORY_SHARE = 0.5; // free beds that had a resident who already left
const BLOCK_SHARE = 0.18; // of free beds without a booking
const CHAIN_SHARE = 0.35; // leaving beds already booked for the next guest
const IMPORT_AFTER_DAYS = 120; // older stays came from the previous CRM
const IMPORTED_BY = "Импорт из amoCRM";
const BLOCK_NOTES = ["Замена матраса", "Сломана кровать", "Протечка, ждём сантехника", "Покраска стен", "Замена окна"];

interface Structure {
  apartments: Apartment[];
  rooms: Room[];
  beds: Bed[];
}

function buildStructure(rng: Rng): Structure {
  const s: Structure = { apartments: [], rooms: [], beds: [] };
  for (const b of BUILDINGS) {
    let aptNo = 1;
    for (let e = 1; e <= b.entrances; e++) {
      for (let floor = FIRST_FLOOR; floor <= b.floors; floor++) {
        for (let pos = 1; pos <= b.aptsPerFloor; pos++, aptNo++) {
          const apt: Apartment = { id: `${b.id}-${aptNo}`, buildingId: b.id, entrance: e, floor, number: aptNo, gender: rng.chance(0.55) ? "m" : "f" };
          s.apartments.push(apt);
          rng.pick(ROOM_LAYOUTS).forEach((capacity, ri) => {
            const room: Room = { id: `${apt.id}-${ri + 1}`, apartmentId: apt.id, index: ri + 1, capacity, price: PRICE_BY_CAPACITY[capacity] };
            s.rooms.push(room);
            for (let n = 1; n <= capacity; n++) s.beds.push({ id: `${room.id}-${n}`, roomId: room.id, index: n });
          });
        }
      }
    }
  }
  return s;
}

function makeName(rng: Rng, gender: Gender): string {
  const surname = rng.pick(SURNAMES);
  return gender === "f" ? `${feminine(surname)} ${rng.pick(FEMALE_FIRST)}` : `${surname} ${rng.pick(MALE_FIRST)}`;
}

const makePhone = (rng: Rng): string =>
  `+7 7${rng.pick(["01", "02", "05", "07", "47", "75", "77", "78"])} ${rng.int(100, 999)} ${rng.int(10, 99)} ${rng.int(10, 99)}`;

const makeIin = (rng: Rng): string | null => (rng.chance(0.85) ? Array.from({ length: 12 }, () => rng.int(0, 9)).join("") : null);

const pickMethod = (rng: Rng): PaymentMethod => (rng.chance(0.68) ? "kaspi" : rng.chance(0.65) ? "cash" : "transfer");

function paymentsFor(rng: Rng, stay: Stay, today: ISODate, profile: "ok" | "debt" | "advance", nextId: () => string): Payment[] {
  const out: Payment[] = [];
  const periods: ISODate[] = [];
  for (let m = 0; ; m++) {
    const start = addMonthsISO(stay.checkIn, m);
    if (start > today || (stay.endedAt && start >= stay.endedAt)) break;
    periods.push(start);
  }
  const skip = profile === "debt" ? rng.int(1, Math.min(2, periods.length)) : 0;
  const paidPeriods = periods.slice(0, periods.length - skip);
  paidPeriods.forEach((start, i) => {
    // pay a few days early or late, but never in the future
    const late = i === 0 ? 0 : rng.int(-3, 4);
    const date = addDaysISO(start, late) <= today ? addDaysISO(start, late) : addDaysISO(start, -rng.int(0, 3));
    const months = profile === "advance" && i === paidPeriods.length - 1 ? rng.int(2, 3) : 1;
    out.push({ id: nextId(), stayId: stay.id, residentId: stay.residentId, amount: stay.monthlyPrice * months, method: pickMethod(rng), kind: "payment", date, note: months > 1 ? `Оплата за ${months} мес.` : null });
  });
  if (profile === "debt" && skip === 1 && rng.chance(0.4) && periods.length) {
    const partial = Math.round((stay.monthlyPrice * rng.int(3, 6)) / 10 / 1000) * 1000;
    out.push({ id: nextId(), stayId: stay.id, residentId: stay.residentId, amount: partial, method: "kaspi", kind: "payment", date: [addDaysISO(periods[periods.length - 1], 2), today].sort()[0], note: "Частично" });
  }
  return out;
}

/** `now` keeps demo chat messages from landing later than the current time. */
const staffOf = (rng: Rng, buildingId: string): string => {
  const pid = BUILDINGS.find((b) => b.id === buildingId)?.propertyId ?? "";
  return rng.chance(0.15) ? "Владелец" : (ADMIN_OF[pid] ?? "Администратор");
};

/** Weighted like a real dorm: most bookings come through WhatsApp. */
function pickSource(rng: Rng): BookingSource {
  const r = rng.next();
  if (r < 0.45) return "whatsapp";
  if (r < 0.65) return "phone";
  if (r < 0.8) return "walk_in";
  if (r < 0.88) return "instagram";
  if (r < 0.95) return "website";
  return "organization";
}

interface Ctx {
  rng: Rng;
  today: ISODate;
  nextId: () => string;
  out: { residents: Resident[]; stays: Stay[]; payments: Payment[]; bookings: Booking[]; blocks: Block[]; cleaning: CleaningMark[] };
}

function addBooking(c: Ctx, bed: Bed, room: Room, gender: Gender, buildingId: string, from: ISODate): void {
  const { rng, today } = c;
  const until = rng.chance(0.3) ? null : addMonthsISO(from, rng.int(1, 6));
  c.out.bookings.push({
    id: c.nextId(), bedId: bed.id, fullName: makeName(rng, gender), phone: makePhone(rng), gender, from, until,
    monthlyPrice: room.price, source: pickSource(rng), createdBy: staffOf(rng, buildingId), createdAt: addDaysISO(today, -rng.int(0, 10)),
  });
}

/** A free bed: maybe a past resident, then a booking, a block, or nothing. */
function seedFreeBed(c: Ctx, bed: Bed, room: Room, gender: Gender, buildingId: string): void {
  const { rng, today, nextId } = c;
  let freeSince = addDaysISO(today, -60); // a block may not start before the last resident left
  if (rng.chance(HISTORY_SHARE)) {
    const endedAt = addDaysISO(today, -rng.int(0, 40));
    freeSince = endedAt;
    const checkIn = addMonthsISO(endedAt, -rng.int(2, 9));
    const resident: Resident = { id: nextId(), fullName: makeName(rng, gender), phone: makePhone(rng), iin: makeIin(rng), gender, createdAt: checkIn };
    const staff = staffOf(rng, buildingId);
    const stay: Stay = { id: nextId(), residentId: resident.id, bedId: bed.id, checkIn, checkOut: endedAt, monthlyPrice: room.price, endedAt, source: pickSource(rng), createdBy: staff };
    c.out.residents.push(resident);
    c.out.stays.push(stay);
    c.out.payments.push(...paymentsFor(rng, stay, today, "ok", nextId));
    if (endedAt >= addDaysISO(today, -1)) c.out.cleaning.push({ bedId: bed.id, since: `${endedAt}T${String(rng.int(8, 12)).padStart(2, "0")}:${rng.int(10, 59)}:00`, by: `Выезд · ${staff}` });
  }
  if (rng.chance(BOOKED_SHARE)) {
    addBooking(c, bed, room, gender, buildingId, addDaysISO(today, rng.int(0, 25)));
    return;
  }
  if (rng.chance(BLOCK_SHARE)) {
    const isClosed = rng.chance(0.2);
    c.out.blocks.push({
      id: nextId(), bedId: bed.id, from: [addDaysISO(today, -rng.int(0, 10)), freeSince].sort().at(-1)!, until: isClosed ? null : addDaysISO(today, rng.int(2, 20)),
      reason: isClosed ? "closed" : "repair", note: isClosed ? "Комната под склад до конца сезона" : rng.pick(BLOCK_NOTES),
      createdBy: staffOf(rng, buildingId), createdAt: addDaysISO(today, -rng.int(0, 10)),
    });
  }
}

function seedOccupiedBed(c: Ctx, bed: Bed, room: Room, gender: Gender, buildingId: string): void {
  const { rng, today, nextId } = c;
  const checkIn = addDaysISO(today, -rng.int(3, 330));
  const resident: Resident = { id: nextId(), fullName: makeName(rng, gender), phone: makePhone(rng), iin: makeIin(rng), gender, createdAt: checkIn };
  const isLeaving = rng.chance(LEAVING_SHARE);
  const planned = isLeaving
    ? addDaysISO(today, rng.chance(0.1) ? -1 : rng.int(0, 7))
    : rng.chance(0.3) ? addMonthsISO(today, rng.int(1, 6)) : null;
  const checkOut = planned && planned > checkIn ? planned : null;
  const isImported = checkIn < addDaysISO(today, -IMPORT_AFTER_DAYS);
  const stay: Stay = {
    id: nextId(), residentId: resident.id, bedId: bed.id, checkIn, checkOut, monthlyPrice: room.price, endedAt: null,
    source: pickSource(rng), createdBy: isImported ? IMPORTED_BY : staffOf(rng, buildingId),
  };
  const profile = rng.chance(DEBTOR_SHARE) ? "debt" : rng.chance(ADVANCE_SHARE) ? "advance" : "ok";
  c.out.residents.push(resident);
  c.out.stays.push(stay);
  c.out.payments.push(...paymentsFor(rng, stay, today, profile, nextId));
  // The next guest is already waiting for this bed: a chain on the timeline.
  if (checkOut && checkOut > today && rng.chance(isLeaving ? CHAIN_SHARE : 0.1)) addBooking(c, bed, room, gender, buildingId, checkOut);
}

const BROKEN_SHARE = 0.025;
const BROKEN: { condition: InventoryItem["condition"]; note: string }[] = [
  { condition: "repair", note: "Сломана дверца" },
  { condition: "repair", note: "Шатается ножка" },
  { condition: "damaged", note: "Порвана обивка" },
  { condition: "missing", note: "Не нашли при обходе" },
  { condition: "repair", note: "Не морозит" },
];

/** The demo keeps its data in localStorage (~5M chars): inventory only where people look first. */
const INVENTORY_PROPERTY = "sat";

/** Typical kits in every room and flat of one property, a few things broken or missing. */
function seedInventory(rng: Rng, allApartments: Apartment[], allRooms: Room[], today: ISODate): InventoryItem[] {
  const buildingIds = new Set(BUILDINGS.filter((b) => b.propertyId === INVENTORY_PROPERTY).map((b) => b.id));
  const apartments = allApartments.filter((a) => buildingIds.has(a.buildingId));
  const aptIds = new Set(apartments.map((a) => a.id));
  const rooms = allRooms.filter((r) => aptIds.has(r.apartmentId));
  const out: InventoryItem[] = [];
  let n = 0;
  const add = (apartmentId: string, roomId: string | null, name: string, quantity: number) => {
    const broken = rng.chance(BROKEN_SHARE) ? rng.pick(BROKEN) : null;
    out.push({
      id: `i${(++n).toString(36)}`, apartmentId, roomId, name, quantity, condition: broken?.condition ?? "ok", note: broken?.note ?? null,
      code: null, updatedAt: today, updatedBy: broken ? "Админ · обход" : "Владелец",
    });
  };
  for (const r of rooms) for (const l of kitFor(r.capacity)) add(r.apartmentId, r.id, l.name, l.quantity);
  for (const a of apartments) for (const l of kitFor("flat")) add(a.id, null, l.name, l.quantity);
  return out;
}

export function seed(today: ISODate, seedValue = 20261128, now = `${today}T23:59:59`): DormData {
  const rng = createRng(seedValue);
  let n = 0;
  const nextId = () => `x${(++n).toString(36)}`;
  const { apartments, rooms, beds } = buildStructure(rng);
  const roomById = new Map(rooms.map((r) => [r.id, r]));
  const aptById = new Map(apartments.map((a) => [a.id, a]));
  const c: Ctx = { rng, today, nextId, out: { residents: [], stays: [], payments: [], bookings: [], blocks: [], cleaning: [] } };

  for (const bed of beds) {
    const room = roomById.get(bed.roomId)!;
    const apt = aptById.get(room.apartmentId)!;
    if (rng.chance(OCCUPANCY)) seedOccupiedBed(c, bed, room, apt.gender, apt.buildingId);
    else seedFreeBed(c, bed, room, apt.gender, apt.buildingId);
  }

  const inventory = seedInventory(rng, apartments, rooms, today);
  const data: DormData = { version: DATA_VERSION, seededAt: today, properties: PROPERTIES, buildings: BUILDINGS, apartments, rooms, beds, ...c.out, chats: [], inventory };
  return { ...data, chats: buildChats(data, rng, today, now) };
}
