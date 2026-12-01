/**
 * Fictional data for the public landing: one building with flats, rooms and
 * beds, and the small steps of an administrator's day that change them. Pure
 * and seeded, so the server and the browser render the same first frame.
 */
import { money } from "@/lib/format";
import type { BedStatus } from "@/lib/types";

export type Gender = "М" | "Ж";

export interface SampleBed {
  status: BedStatus;
  hasDebt: boolean;
  isDirty: boolean;
  resident: string | null;
  /** One line under the name: paid until, the debt, the booking date. */
  note: string;
  price: number;
}

export interface SampleApartment {
  number: number;
  floor: number;
  gender: Gender;
  needsRepair: boolean;
  rooms: SampleBed[][];
}

/** Top floor first, like the board. */
export type SampleBuilding = SampleApartment[][];

export type Filter = "all" | "free" | "booked" | "leaving" | "debt" | "dirty" | "repair";

export type EventKind = "payment" | "booking" | "checkin" | "leaving" | "overdue" | "vacated" | "cleaned";
export type EventTone = "free" | "booked" | "leaving" | "debt" | "ink";

export interface DayEvent {
  kind: EventKind;
  title: string;
  detail: string;
  tone: EventTone;
}

/** The ground floor is the lobby, as in the app's generated buildings. */
const FIRST_FLOOR = 2;
const ROOM_SHAPES = [[2, 3, 4], [3, 3], [2, 2, 3], [3, 4], [2, 3, 3]];
const PRICE_BY_CAPACITY: Record<number, number> = { 2: 55_000, 3: 45_000, 4: 38_000 };
const SURNAMES = ["Ахметов", "Серикбаев", "Нурланов", "Касымов", "Оспанов", "Сапаров", "Ермеков", "Байжанов", "Утепов", "Каримов", "Жумабеков", "Тулегенов"];
const INITIALS = ["Д.", "Е.", "А.", "Т.", "Р.", "М.", "С.", "К."];
const BLOCK_NOTES = ["Замена окна до пятницы", "Ремонт кровати", "Покраска стен"];
const REPAIR_SHARE = 0.07;
/** Of the steps that land on a lived-in bed, the share that is just its monthly payment. */
const PAY_SHARE = 0.7;

/** mulberry32: small and seeded. */
export function prng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(rnd: () => number, list: readonly T[]): T => list[Math.floor(rnd() * list.length)];

export function residentName(rnd: () => number, gender: Gender): string {
  const surname = pick(rnd, SURNAMES);
  return `${gender === "Ж" ? `${surname}а` : surname} ${pick(rnd, INITIALS)}`;
}

function sampleBed(rnd: () => number, gender: Gender, price: number): SampleBed {
  const r = rnd();
  const status: BedStatus = r < 0.13 ? "free" : r < 0.2 ? "booked" : r < 0.27 ? "leaving" : r < 0.3 ? "blocked" : "busy";
  const isLived = status === "busy" || status === "leaving";
  const hasDebt = isLived && rnd() < 0.06;
  const isDirty = status === "free" && rnd() < 0.3;
  const resident = status === "free" || status === "blocked" ? null : residentName(rnd, gender);
  const note =
    hasDebt ? `Долг ${money(price)} · ${3 + Math.floor(rnd() * 20)} дн.`
      : status === "leaving" ? `Выезд через ${1 + Math.floor(rnd() * 6)} дн.`
        : status === "booked" ? "Бронь с понедельника · WhatsApp"
          : status === "blocked" ? pick(rnd, BLOCK_NOTES)
            : status === "free" ? `${isDirty ? "Нужна уборка · " : ""}${money(price)} в месяц`
              : `Оплачено до ${5 + Math.floor(rnd() * 24)}-го`;
  return { status, hasDebt, isDirty, resident, note, price };
}

export function sampleBuilding(floors: number, perFloor: number, seed: number): SampleBuilding {
  const rnd = prng(seed);
  return Array.from({ length: floors }, (_, f) => {
    const floor = FIRST_FLOOR + floors - 1 - f;
    return Array.from({ length: perFloor }, (_, i) => {
      const gender: Gender = (floor + i) % 2 ? "Ж" : "М";
      const shape = ROOM_SHAPES[(f * perFloor + i) % ROOM_SHAPES.length];
      return {
        number: (floor - FIRST_FLOOR) * perFloor + i + 1,
        floor,
        gender,
        needsRepair: rnd() < REPAIR_SHARE,
        rooms: shape.map((capacity) => Array.from({ length: capacity }, () => sampleBed(rnd, gender, PRICE_BY_CAPACITY[capacity]))),
      };
    });
  });
}

export function isMatch(bed: SampleBed, apt: SampleApartment, filter: Filter): boolean {
  switch (filter) {
    case "all": return true;
    case "debt": return bed.hasDebt;
    case "dirty": return bed.isDirty;
    case "repair": return apt.needsRepair;
    default: return bed.status === filter;
  }
}

export function countMatching(building: SampleBuilding, filter: Filter): number {
  return building.flat().reduce((n, apt) => n + apt.rooms.flat().filter((b) => isMatch(b, apt, filter)).length, 0);
}

/**
 * The bed's next state and what happened, in words. `roll` (0..1) decides
 * between a departure and an overdue payment for a lived-in bed.
 */
export function advance(bed: SampleBed, apt: number, name: string, roll: number): { bed: SampleBed; event: DayEvent } | null {
  const where = `кв. ${apt}`;
  const who = bed.resident ?? name;
  if (bed.hasDebt) {
    return { bed: { ...bed, hasDebt: false, note: "Оплачено до 14-го" }, event: { kind: "payment", title: `Оплата · +${money(bed.price)}`, detail: `${who} · ${where} · Kaspi`, tone: "free" } };
  }
  switch (bed.status) {
    case "free":
      if (bed.isDirty) return { bed: { ...bed, isDirty: false, note: `${money(bed.price)} в месяц` }, event: { kind: "cleaned", title: "Место убрано", detail: `${where} · готово к заезду`, tone: "ink" } };
      return { bed: { ...bed, status: "booked", resident: name, note: "Бронь с понедельника · WhatsApp" }, event: { kind: "booking", title: "Новая бронь", detail: `${name} · ${where}`, tone: "booked" } };
    case "booked":
      return { bed: { ...bed, status: "busy", note: "Оплачено до 14-го" }, event: { kind: "checkin", title: "Заселение", detail: `${who} · ${where}`, tone: "ink" } };
    case "busy":
      // most of a lived-in bed's days are its monthly payment: the building stays a real dorm, not a slow exodus
      if (roll < PAY_SHARE) return { bed: { ...bed, note: "Оплачено до 14-го" }, event: { kind: "payment", title: `Оплата · +${money(bed.price)}`, detail: `${who} · ${where} · Kaspi`, tone: "free" } };
      return roll < PAY_SHARE + (1 - PAY_SHARE) / 2
        ? { bed: { ...bed, status: "leaving", note: "Выезд через 3 дн." }, event: { kind: "leaving", title: "Выезд через 3 дня", detail: `${who} · ${where}`, tone: "leaving" } }
        : { bed: { ...bed, hasDebt: true, note: `Долг ${money(bed.price)} · 1 дн.` }, event: { kind: "overdue", title: "Срок оплаты прошёл", detail: `${who} · ${where} · ${money(bed.price)}`, tone: "debt" } };
    case "leaving":
      return { bed: { ...bed, status: "free", resident: null, isDirty: true, note: `Нужна уборка · ${money(bed.price)} в месяц` }, event: { kind: "vacated", title: "Место освободилось", detail: `${where} · нужна уборка`, tone: "free" } };
    default:
      return null;
  }
}

/** A copy of the building with one bed replaced. */
export function withBed(building: SampleBuilding, f: number, a: number, r: number, b: number, next: SampleBed): SampleBuilding {
  return building.map((row, fi) =>
    fi !== f ? row : row.map((apt, ai) =>
      ai !== a ? apt : { ...apt, rooms: apt.rooms.map((room, ri) => (ri !== r ? room : room.map((bed, bi) => (bi === b ? next : bed)))) }),
  );
}
