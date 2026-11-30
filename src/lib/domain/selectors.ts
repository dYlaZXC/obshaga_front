import type { Apartment, Bed, BedStatus, Block, Booking, Building, CleaningMark, DormData, ISODate, Resident, Room, Stay } from "@/lib/types";
import { computeAccount, groupPaymentsByStay, type Account } from "./billing";
import { addDaysISO, daysBetween } from "./dates";
import { bedStatus, coversDay, LEAVING_WINDOW_DAYS } from "./occupancy";
import { attentionIndex } from "./inventory";

export interface BedView {
  bed: Bed;
  room: Room;
  apartment: Apartment;
  building: Building;
  stay: Stay | null;
  resident: Resident | null;
  /** Nearest current-or-future booking; `bookings` has all of them in date order. */
  booking: Booking | null;
  bookings: Booking[];
  /** The block covering today, else the next upcoming one. */
  block: Block | null;
  cleaning: CleaningMark | null;
  account: Account | null;
  /** Occupancy layer (the fill). */
  status: BedStatus;
  /** Independent layers shown as markers, never as the fill. */
  hasDebt: boolean;
  isDirty: boolean;
  /** Something in this bed's room, or shared by its flat, is broken or missing. */
  needsRepair: boolean;
  isArrivalToday: boolean;
  isDepartureToday: boolean;
}

export interface ResidentRow {
  resident: Resident;
  stay: Stay;
  place: BedView;
  account: Account;
  /** Debt over every stay of this resident, incl. ones left after a move. */
  totalDebt: number;
}

export type StatusCounts = Record<BedStatus, number> & { total: number; debt: number; dirty: number; repair: number };

export interface DormIndex {
  today: ISODate;
  beds: BedView[];
  bedById: Map<string, BedView>;
  residentById: Map<string, Resident>;
  rows: ResidentRow[];
  rowByResident: Map<string, ResidentRow>;
  accountByStay: Map<string, Account>;
  counts: StatusCounts;
  countsByBuilding: Map<string, StatusCounts>;
}

const emptyCounts = (): StatusCounts => ({ free: 0, booked: 0, busy: 0, leaving: 0, blocked: 0, total: 0, debt: 0, dirty: 0, repair: 0 });

/** Records on a bed that are still relevant today, in date order. */
function upcomingByBed<T extends { bedId: string; from: ISODate; until: ISODate | null }>(items: readonly T[], today: ISODate): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const it of items) {
    if (it.until !== null && it.until <= today) continue;
    const list = map.get(it.bedId);
    if (list) list.push(it);
    else map.set(it.bedId, [it]);
  }
  for (const list of map.values()) list.sort((a, b) => a.from.localeCompare(b.from));
  return map;
}

function byId<T extends { id: string }>(items: readonly T[]): Map<string, T> {
  return new Map(items.map((i) => [i.id, i]));
}

function lookup<T>(map: Map<string, T>, id: string, what: string): T {
  const v = map.get(id);
  if (!v) throw new Error(`Broken reference: ${what} ${id}`);
  return v;
}

export function buildIndex(data: DormData, today: ISODate): DormIndex {
  const rooms = byId(data.rooms);
  const apts = byId(data.apartments);
  const buildings = byId(data.buildings);
  const residentById = byId(data.residents);
  const activeByBed = new Map(data.stays.filter((s) => !s.endedAt).map((s) => [s.bedId, s]));
  const bookingsByBed = upcomingByBed(data.bookings, today);
  const blocksByBed = upcomingByBed(data.blocks, today);
  const cleaningByBed = new Map(data.cleaning.map((c) => [c.bedId, c]));
  const attention = attentionIndex(data.inventory);
  const paymentsByStay = groupPaymentsByStay(data.payments);
  const accountByStay = new Map(data.stays.map((s) => [s.id, computeAccount(s, paymentsByStay.get(s.id) ?? [], today)]));

  const debtByResident = new Map<string, number>();
  for (const s of data.stays) {
    const debt = accountByStay.get(s.id)?.debt ?? 0;
    debtByResident.set(s.residentId, (debtByResident.get(s.residentId) ?? 0) + debt);
  }

  const counts = emptyCounts();
  const countsByBuilding = new Map(data.buildings.map((b) => [b.id, emptyCounts()]));

  const beds = data.beds.map((bed): BedView => {
    const room = lookup(rooms, bed.roomId, "room");
    const apartment = lookup(apts, room.apartmentId, "apartment");
    const building = lookup(buildings, apartment.buildingId, "building");
    const stay = activeByBed.get(bed.id) ?? null;
    const bookings = bookingsByBed.get(bed.id) ?? [];
    const booking = bookings[0] ?? null;
    const blocks = blocksByBed.get(bed.id) ?? [];
    const block = blocks.find((b) => coversDay(b, today)) ?? blocks[0] ?? null;
    const cleaning = cleaningByBed.get(bed.id) ?? null;
    const account = stay ? (accountByStay.get(stay.id) ?? null) : null;
    const status = bedStatus({ stay, nextBooking: booking, block, today });
    const resident = stay ? (residentById.get(stay.residentId) ?? null) : null;
    const hasDebt = stay ? (debtByResident.get(stay.residentId) ?? 0) > 0 : false;
    const needsRepair = attention.rooms.has(room.id) || attention.flats.has(apartment.id);

    for (const c of [counts, countsByBuilding.get(building.id)]) {
      if (!c) continue;
      c[status] += 1;
      c.total += 1;
      if (hasDebt) c.debt += 1;
      if (cleaning) c.dirty += 1;
      if (needsRepair) c.repair += 1;
    }
    return {
      bed, room, apartment, building, stay, resident, booking, bookings, block, cleaning, account, status,
      hasDebt,
      isDirty: cleaning !== null,
      needsRepair,
      isArrivalToday: booking?.from === today,
      isDepartureToday: stay?.checkOut === today,
    };
  });

  const rows = beds.flatMap((place): ResidentRow[] =>
    place.stay && place.resident && place.account
      ? [{ resident: place.resident, stay: place.stay, place, account: place.account, totalDebt: debtByResident.get(place.resident.id) ?? 0 }]
      : [],
  );

  return {
    today,
    beds,
    bedById: new Map(beds.map((b) => [b.bed.id, b])),
    residentById,
    rows,
    rowByResident: new Map(rows.map((r) => [r.resident.id, r])),
    accountByStay,
    counts,
    countsByBuilding,
  };
}

// ── work lists ──────────────────────────────────────────────────────────

export const debtors = (idx: DormIndex): ResidentRow[] =>
  idx.rows.filter((r) => r.totalDebt > 0).sort((a, b) => b.account.overdueDays - a.account.overdueDays || b.totalDebt - a.totalDebt);

/** Planned check-outs within the window, including overdue ones nobody processed. */
export const leavingSoon = (idx: DormIndex): ResidentRow[] =>
  idx.rows
    .filter((r) => r.stay.checkOut && daysBetween(idx.today, r.stay.checkOut) <= LEAVING_WINDOW_DAYS)
    .sort((a, b) => (a.stay.checkOut ?? "").localeCompare(b.stay.checkOut ?? ""));

export const arrivalsSoon = (idx: DormIndex): BedView[] => {
  const limit = addDaysISO(idx.today, LEAVING_WINDOW_DAYS);
  return idx.beds
    .filter((b) => !b.stay && b.booking && b.booking.from <= limit)
    .sort((a, b) => (a.booking?.from ?? "").localeCompare(b.booking?.from ?? ""));
};

export const freeBeds = (idx: DormIndex): BedView[] => idx.beds.filter((b) => b.status === "free");

/** Hotel convention: blocked (out of order) beds are not sellable, so they leave the denominator. */
export const occupancyRate = (c: StatusCounts): number => {
  const sellable = c.total - c.blocked;
  return sellable > 0 ? (c.busy + c.leaving) / sellable : 0;
};

export const dirtyArrivals = (idx: DormIndex): BedView[] => idx.beds.filter((b) => b.isArrivalToday && b.isDirty);
