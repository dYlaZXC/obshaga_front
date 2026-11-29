import type { BedStatus, DormData } from "@/lib/types";
import { countLabel, DAYS, money, relativeDay, shortName } from "@/lib/format";
import { daysBetween } from "./dates";
import { arrivalsSoon, debtors, dirtyArrivals, leavingSoon, type DormIndex } from "./selectors";

export interface Notice {
  id: string;
  tone: BedStatus | "chat" | "debt" | "dirty";
  title: string;
  detail: string;
  residentId: string | null;
  href: string | null;
}

const MAX_DEBTORS = 6;

export function buildNotices(data: DormData, idx: DormIndex): Notice[] {
  const chats: Notice[] = data.chats
    .filter((c) => c.unread > 0)
    .flatMap((c) => {
      const r = idx.residentById.get(c.residentId);
      const last = c.messages[c.messages.length - 1];
      return r && last ? [{ id: `chat-${c.residentId}`, tone: "chat" as const, title: `${shortName(r.fullName)} написал(а)`, detail: last.text, residentId: null, href: `/chats?c=${c.residentId}` }] : [];
    });

  const arrivals: Notice[] = arrivalsSoon(idx)
    .filter((b) => b.booking && daysBetween(idx.today, b.booking.from) <= 1)
    .map((b) => ({
      id: `arr-${b.booking!.id}`,
      tone: "booked",
      title: `${shortName(b.booking!.fullName)} заезжает ${relativeDay(b.booking!.from, idx.today)}`,
      detail: `${b.building.short} · кв. ${b.apartment.number} · бронь`,
      residentId: null,
      href: `/board?b=${b.building.id}&s=booked`,
    }));

  const leaving: Notice[] = leavingSoon(idx)
    .filter((r) => r.stay.checkOut && daysBetween(idx.today, r.stay.checkOut) <= 1)
    .map((r) => ({
      id: `out-${r.stay.id}`,
      tone: "leaving",
      title: `${shortName(r.resident.fullName)} выезжает ${relativeDay(r.stay.checkOut!, idx.today)}`,
      detail: `${r.place.building.short} · кв. ${r.place.apartment.number}`,
      residentId: r.resident.id,
      href: null,
    }));

  const debt: Notice[] = debtors(idx)
    .slice(0, MAX_DEBTORS)
    .map((r) => ({
      id: `debt-${r.stay.id}`,
      tone: "debt",
      title: `${shortName(r.resident.fullName)} не оплатил(а) ${countLabel(r.account.overdueDays, DAYS)}`,
      detail: `Долг ${money(r.totalDebt)}`,
      residentId: r.resident.id,
      href: null,
    }));

  // Most urgent: a guest arrives today and the bed is still not cleaned.
  const dirty: Notice[] = dirtyArrivals(idx).map((b) => ({
    id: `dirty-${b.bed.id}`,
    tone: "dirty",
    title: `Заезд сегодня — место не убрано`,
    detail: `${b.building.short} · кв. ${b.apartment.number} · комн. ${b.room.index} · место ${b.bed.index}`,
    residentId: null,
    href: `/board?b=${b.building.id}&bed=${b.bed.id}`,
  }));

  return [...dirty, ...chats, ...arrivals, ...leaving, ...debt];
}
