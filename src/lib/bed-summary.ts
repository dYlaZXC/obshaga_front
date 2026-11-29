import { addDaysISO } from "@/lib/domain/dates";
import type { BedView } from "@/lib/domain/selectors";
import { dateDay, dateShort, money, relativeDay } from "@/lib/format";
import { BLOCK_REASON, STATUS } from "@/lib/status";
import type { ISODate } from "@/lib/types";

export interface BedSummary {
  /** Who or what is on the bed: a name, "Ремонт", "Свободно". */
  title: string;
  /** When it changes: "до 12 декабря", "заезд завтра", "по 5 декабря". */
  detail: string;
  /** Independent layers, the same ones the pip shows as markers. */
  flags: { kind: "debt" | "dirty" | "arrival"; text: string }[];
}

/** The last night of a half-open period, in words. */
const lastNight = (until: ISODate | null) => (until ? `по ${dateDay(addDaysISO(until, -1))}` : "без срока");

/** One line per bed for the hover card on the board. */
export function bedSummary(b: BedView, today: ISODate): BedSummary {
  const flags: BedSummary["flags"] = [];
  if (b.hasDebt && b.account) flags.push({ kind: "debt", text: `долг ${money(b.account.debt)}` });
  if (b.isDirty) flags.push({ kind: "dirty", text: "нужна уборка" });
  if (b.isArrivalToday && b.stay) flags.push({ kind: "arrival", text: "после выезда — заезд сегодня" });

  if (b.stay) {
    const out = b.stay.checkOut;
    const detail = !out ? "без срока" : out < today ? "выезд просрочен" : b.status === "leaving" ? `выезд ${relativeDay(out, today)}` : `до ${dateDay(out)}`;
    return { title: b.resident?.fullName ?? STATUS.busy.label, detail, flags };
  }
  if (b.status === "booked" && b.booking) {
    return { title: b.booking.fullName, detail: `заезд ${relativeDay(b.booking.from, today)}`, flags };
  }
  if (b.status === "blocked" && b.block) {
    return { title: BLOCK_REASON[b.block.reason], detail: lastNight(b.block.until), flags };
  }
  // Free now; say what is coming so nobody promises the bed for too long.
  const next = b.booking ? `бронь с ${dateShort(b.booking.from)}` : b.block ? `${BLOCK_REASON[b.block.reason].toLowerCase()} с ${dateShort(b.block.from)}` : "";
  return { title: STATUS.free.label, detail: next, flags };
}
