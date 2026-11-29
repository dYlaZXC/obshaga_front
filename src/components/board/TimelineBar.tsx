"use client";

import { cn } from "@/lib/cn";
import type { Interval } from "@/lib/domain/availability";
import { addDaysISO, daysBetween } from "@/lib/domain/dates";
import { LEAVING_WINDOW_DAYS } from "@/lib/domain/occupancy";
import type { BedView } from "@/lib/domain/selectors";
import { dateDay, shortName } from "@/lib/format";
import { BLOCK_REASON, SOURCE_LABEL } from "@/lib/status";
import type { DormData, ISODate } from "@/lib/types";

type Props = { interval: Interval; first: ISODate; days: number; today: ISODate; data: DormData; bed: BedView; onOpen: () => void };

interface BarInfo {
  label: string;
  detail: string;
  className: string;
  hasDebt: boolean;
}

const HATCH = "bg-[repeating-linear-gradient(135deg,var(--color-blocked)_0_2px,var(--color-paper-2)_2px_6px)]";

/** Text inside every bar names what it is (WCAG 1.4.1): colour is never the only cue. */
function describeBar(i: Interval, data: DormData, today: ISODate, bed: BedView): BarInfo {
  const range = `с ${dateDay(i.start)}${i.end ? ` по ${dateDay(addDaysISO(i.end, -1))}` : ", без срока"}`;
  if (i.kind === "block") {
    const b = data.blocks.find((x) => x.id === i.id);
    const reason = b ? BLOCK_REASON[b.reason] : "Блокировка";
    return { label: `${reason}${b?.note ? ` · ${b.note}` : ""}`, detail: `${reason} ${range}. Поставил: ${b?.createdBy ?? "—"}`, className: cn(HATCH, "border border-blocked text-ink"), hasDebt: false };
  }
  if (i.kind === "booking") {
    const b = data.bookings.find((x) => x.id === i.id);
    const source = b ? SOURCE_LABEL[b.source] : "";
    return { label: `Бронь · ${b ? shortName(b.fullName) : ""} · ${source}`, detail: `Бронь: ${b?.fullName ?? ""}, ${range}. Источник: ${source}. Внёс: ${b?.createdBy ?? "—"}`, className: "border border-booked bg-booked-tint text-booked", hasDebt: false };
  }
  const s = data.stays.find((x) => x.id === i.id);
  const r = data.residents.find((x) => x.id === s?.residentId);
  const name = r ? shortName(r.fullName) : "Жилец";
  if (s?.endedAt) return { label: `${name} · выехал`, detail: `${r?.fullName ?? ""} жил ${range}`, className: "bg-busy-tint text-ink-2", hasDebt: false };
  const isLeaving = s?.checkOut && daysBetween(today, s.checkOut) <= LEAVING_WINDOW_DAYS;
  // Overdue check-out: the bar runs to today (the bed is still taken), say so in words.
  const isOverdue = Boolean(s?.checkOut && s.checkOut < today);
  const isActiveHere = bed.stay?.id === s?.id;
  const when = isOverdue ? ` · выезд просрочен (${dateDay(s!.checkOut!)})` : isLeaving ? ` · выезд ${dateDay(s!.checkOut!)}` : "";
  const stayRange = isOverdue ? `с ${dateDay(i.start)}, выезд был ${dateDay(s!.checkOut!)} и не оформлен` : range;
  return {
    label: `${name}${when}`,
    detail: `${r?.fullName ?? ""} проживает ${stayRange}${isActiveHere && bed.hasDebt ? ". Есть долг" : ""}`,
    className: isLeaving ? "bg-leaving text-ink" : "bg-busy text-white",
    hasDebt: isActiveHere && bed.hasDebt,
  };
}

export function TimelineBar({ interval: i, first, days, today, data, bed, onOpen }: Props) {
  const s = daysBetween(first, i.start);
  const e = i.end === null ? Infinity : daysBetween(first, i.end);
  const left = Math.max(0, s);
  const right = Math.min(days, e);
  const info = describeBar(i, data, today, bed);
  const isClippedLeft = s < 0;
  const isClippedRight = e > days;

  return (
    <button type="button" onClick={onOpen} title={info.detail} aria-label={info.detail}
      style={{ left: `calc(${(left / days) * 100}% + 2px)`, width: `calc(${((right - left) / days) * 100}% - 4px)` }}
      className={cn(
        "absolute inset-y-[5px] z-[1] flex items-center overflow-hidden rounded-[6px] px-2 text-left text-[11.5px] font-medium whitespace-nowrap shadow-card",
        "transition-[filter,transform] hover:brightness-95 focus-visible:z-[2] active:scale-[0.99]",
        isClippedLeft && "rounded-l-none",
        isClippedRight && "rounded-r-none",
        info.className,
      )}>
      {isClippedLeft && <span aria-hidden className="mr-1 opacity-60">‹</span>}
      <span className="truncate">{info.label}</span>
      {isClippedRight && <span aria-hidden className="ml-auto pl-1 opacity-60">›</span>}
      {info.hasDebt && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-debt" />}
    </button>
  );
}
