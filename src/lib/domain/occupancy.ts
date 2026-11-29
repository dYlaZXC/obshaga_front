import type { BedStatus, ISODate } from "@/lib/types";
import { addDaysISO, daysBetween } from "./dates";

export const LEAVING_WINDOW_DAYS = 7;
/** A free bed counts as "booked" once its next booking starts within this many days. */
export const BOOKED_WINDOW_DAYS = 7;

interface BedStatusInput {
  stay: { checkOut: ISODate | null } | null;
  nextBooking: { from: ISODate } | null;
  /** The block covering or following today, if any. */
  block: { from: ISODate; until: ISODate | null } | null;
  today: ISODate;
}

export const coversDay = (p: { from: ISODate; until: ISODate | null }, day: ISODate): boolean =>
  p.from <= day && (p.until === null || day < p.until);

/**
 * Occupancy only — what the pip fill shows. Debt and cleaning are separate
 * flags. A resident on the bed always wins: the bed is physically taken.
 */
export function bedStatus({ stay, nextBooking, block, today }: BedStatusInput): BedStatus {
  if (stay) {
    if (stay.checkOut && daysBetween(today, stay.checkOut) <= LEAVING_WINDOW_DAYS) return "leaving";
    return "busy";
  }
  if (block && coversDay(block, today)) return "blocked";
  if (nextBooking && nextBooking.from <= addDaysISO(today, BOOKED_WINDOW_DAYS)) return "booked";
  return "free";
}

export const STATUS_ORDER: readonly BedStatus[] = ["free", "booked", "busy", "leaving", "blocked"];
