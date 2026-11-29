import type { BedView } from "@/lib/domain/selectors";
import type { ISODate } from "@/lib/types";

export interface RoomStats {
  id: string;
  index: number;
  capacity: number;
  price: number;
  free: number;
  beds: BedView[];
}

export interface ApartmentStats {
  total: number;
  /** Beds with someone living on them (incl. those leaving soon). */
  living: number;
  free: number;
  booked: number;
  blocked: number;
  /** Living residents with nothing owed. */
  paid: number;
  debtors: number;
  debt: number;
  rooms: RoomStats[];
  /** Nearest check-out from today on. */
  nextOut: { name: string; date: ISODate } | null;
  /** Nearest booked arrival. */
  nextIn: { name: string; date: ISODate } | null;
}

/** "Мусин Серик Ерланович" → "Мусин С." */
export function shortName(fullName: string): string {
  const [last, first] = fullName.trim().split(/\s+/);
  return first ? `${last} ${first[0]}.` : last;
}

function earliest<T extends { date: ISODate }>(items: T[]): T | null {
  return items.reduce<T | null>((min, x) => (min === null || x.date < min.date ? x : min), null);
}

/** One apartment at a glance: who lives, who pays, what changes next. */
export function apartmentStats(beds: readonly BedView[], today: ISODate): ApartmentStats {
  const living = beds.filter((b) => b.stay !== null);
  const debtors = living.filter((b) => b.hasDebt);

  const roomIds = [...new Set(beds.map((b) => b.room.id))];
  const rooms = roomIds.map((id) => {
    const rb = beds.filter((b) => b.room.id === id);
    const r = rb[0].room;
    return { id, index: r.index, capacity: r.capacity, price: r.price, free: rb.filter((b) => b.status === "free").length, beds: rb };
  });

  const outs = living.flatMap((b) =>
    b.stay?.checkOut && b.stay.checkOut >= today ? [{ name: b.resident?.fullName ?? "Жилец", date: b.stay.checkOut }] : [],
  );
  const ins = beds.flatMap((b) => (b.booking ? [{ name: b.booking.fullName, date: b.booking.from }] : []));

  return {
    total: beds.length,
    living: living.length,
    free: beds.filter((b) => b.status === "free").length,
    booked: beds.filter((b) => b.status === "booked").length,
    blocked: beds.filter((b) => b.status === "blocked").length,
    paid: living.length - debtors.length,
    debtors: debtors.length,
    debt: debtors.reduce((s, b) => s + (b.account?.debt ?? 0), 0),
    rooms,
    nextOut: earliest(outs),
    nextIn: earliest(ins),
  };
}
