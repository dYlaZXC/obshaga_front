"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState, type MouseEvent } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { Button, IconButton } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { bedIntervals, type Interval, type Period } from "@/lib/domain/availability";
import { addDaysISO, daysBetween, fromISO } from "@/lib/domain/dates";
import type { BedView } from "@/lib/domain/selectors";
import { useBedLink, useQueryState, useResidentLink } from "@/lib/hooks/use-query-state";
import { useUi } from "@/lib/store/ui-store";
import type { DormData, ISODate } from "@/lib/types";
import { TimelineBar } from "./TimelineBar";

type Span = "14" | "31";
const SPANS: Span[] = ["14", "31"];
const LEAD_DAYS = 3; // show a little of the past for context
const WEEKDAY = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];
const MONTH = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

type Props = { beds: BedView[]; isMatch: (b: BedView) => boolean; isFiltered: boolean; period: Period | null };

/** Apartments in number order, beds by room and index — like reading the corridor. */
function groupByApartment(beds: BedView[]): BedView[][] {
  const map = new Map<string, BedView[]>();
  for (const b of beds) map.set(b.apartment.id, [...(map.get(b.apartment.id) ?? []), b]);
  return [...map.values()]
    .sort((a, b) => a[0].apartment.number - b[0].apartment.number)
    .map((list) => list.sort((x, y) => x.room.index - y.room.index || x.bed.index - y.bed.index));
}

/** Mews-style timeline: rows are beds, columns are days, stays/bookings/blocks are bars. */
export function Timeline({ beds, isMatch, isFiltered, period }: Props) {
  const { data, today } = useDormData();
  const [span, setSpan] = useQueryState<Span>("span", "14", SPANS);
  const [start, setStart] = useState<ISODate>(() => addDaysISO(period?.start ?? today, -LEAD_DAYS));
  const days = Number(span);
  const dates = useMemo(() => Array.from({ length: days }, (_, i) => addDaysISO(start, i)), [start, days]);
  const intervals = useMemo(() => bedIntervals(data, today), [data, today]);
  const groups = useMemo(() => groupByApartment(beds), [beds]);
  const step = span === "14" ? 7 : 14;

  return (
    <section aria-label="Календарь мест" className="mt-3 flex min-h-[420px] flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-card max-lg:h-[72dvh] lg:h-[calc(100dvh-330px)]">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <IconButton label="Раньше" onClick={() => setStart(addDaysISO(start, -step))}><ChevronLeft size={18} /></IconButton>
        <Button size="sm" onClick={() => setStart(addDaysISO(today, -LEAD_DAYS))}>Сегодня</Button>
        <IconButton label="Позже" onClick={() => setStart(addDaysISO(start, step))}><ChevronRight size={18} /></IconButton>
        <span className="ml-1 text-sm font-medium capitalize">{rangeLabel(dates)}</span>
        <Segmented look="track" label="Масштаб" value={span} onChange={setSpan} className="ml-auto"
          options={[{ value: "14", label: "2 недели" }, { value: "31", label: "Месяц" }]} />
      </div>

      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
        <div className="min-w-max" style={{ ["--days" as string]: days }}>
          <DayHeader dates={dates} today={today} period={period} />
          {groups.map((beds) => (
            <ApartmentRows key={beds[0].apartment.id} beds={beds} dates={dates} today={today} intervals={intervals}
              data={data} isMatch={isMatch} isFiltered={isFiltered} period={period} />
          ))}
        </div>
      </div>
    </section>
  );
}

function rangeLabel(dates: ISODate[]): string {
  const a = fromISO(dates[0]);
  const b = fromISO(dates[dates.length - 1]);
  return `${a.getDate()} ${MONTH[a.getMonth()]} — ${b.getDate()} ${MONTH[b.getMonth()]} ${b.getFullYear()}`;
}

const LABEL_W = "w-[150px] shrink-0";
const TRACK_MIN = "min-w-[calc(var(--days)*40px)]";

function DayHeader({ dates, today, period }: { dates: ISODate[]; today: ISODate; period: Period | null }) {
  return (
    <div className="sticky top-0 z-[3] flex border-b border-line bg-surface">
      <div className={`${LABEL_W} sticky left-0 z-[4] border-r border-line bg-surface px-3 py-2 text-[11px] font-semibold text-muted`}>Место</div>
      <div className={`flex flex-1 ${TRACK_MIN}`}>
        {dates.map((d) => {
          const day = fromISO(d);
          const isToday = d === today;
          const isWeekend = day.getDay() === 0 || day.getDay() === 6;
          const inPeriod = period && d >= period.start && (period.end === null || d < period.end);
          return (
            <div key={d} aria-current={isToday ? "date" : undefined}
              className={`flex-1 border-r border-line/60 py-1.5 text-center leading-tight ${isWeekend ? "bg-paper/60" : ""} ${inPeriod ? "bg-booked-tint/70" : ""}`}>
              <div className={`text-[10px] ${isToday ? "font-semibold text-ink" : "text-muted"}`}>{isToday ? "сегодня" : WEEKDAY[day.getDay()]}</div>
              <div className={`tnum mx-auto mt-0.5 grid size-6 place-items-center rounded-full text-[12px] font-semibold ${isToday ? "bg-ink text-paper" : ""}`}>
                {day.getDate()}
              </div>
              {day.getDate() === 1 && <div className="text-[9.5px] text-muted">{MONTH[day.getMonth()]}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

type RowsProps = {
  beds: BedView[];
  dates: ISODate[];
  today: ISODate;
  intervals: Map<string, Interval[]>;
  data: DormData;
  isMatch: (b: BedView) => boolean;
  isFiltered: boolean;
  period: Period | null;
};

function ApartmentRows({ beds, dates, today, intervals, data, isMatch, isFiltered, period }: RowsProps) {
  const apt = beds[0].apartment;
  if (isFiltered && !beds.some(isMatch)) return null;
  return (
    // content-visibility: hundreds of rows, only the visible ones get laid out
    <div className="[contain-intrinsic-size:auto_200px] [content-visibility:auto]">
      <div className="sticky left-0 flex w-max items-center gap-2 bg-surface px-3 pt-3 pb-1 text-[12px]">
        <span className="font-semibold">Кв. {apt.number}</span>
        <span className="text-muted">{apt.floor} этаж · подъезд {apt.entrance} · {apt.gender === "f" ? "женская" : "мужская"}</span>
      </div>
      {beds.map((b) => (
        <BedRow key={b.bed.id} b={b} dates={dates} today={today} intervals={intervals.get(b.bed.id) ?? []} data={data}
          isDim={isFiltered && !isMatch(b)} period={period} />
      ))}
    </div>
  );
}

type BedRowProps = { b: BedView; dates: ISODate[]; today: ISODate; intervals: Interval[]; data: DormData; isDim: boolean; period: Period | null };

function BedRow({ b, dates, today, intervals, data, isDim, period }: BedRowProps) {
  const openBed = useBedLink();
  const openResident = useResidentLink();
  const open = useUi((s) => s.open);
  const first = dates[0];
  const days = dates.length;
  const end = addDaysISO(first, days);
  const visible = intervals.filter((i) => i.start < end && (i.end === null || i.end > first));
  const todayIdx = daysBetween(first, today);

  // Mouse shortcut: click an empty day to book from it. The keyboard path is the
  // row button → bed card → "Забронировать" (WCAG 2.5.7: no drag/pointer-only actions).
  const bookFromDay = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const day = addDaysISO(first, Math.floor(((e.clientX - rect.left) / rect.width) * days));
    if (day < today) return;
    open({ kind: "checkin", bedId: b.bed.id, mode: day === today ? "checkin" : "book", from: day });
  };

  return (
    <div className={`group flex h-9 border-b border-line/50 transition-opacity ${isDim ? "opacity-35" : ""}`}>
      <button type="button" onClick={() => openBed(b.bed.id)}
        className={`${LABEL_W} sticky left-0 z-[2] flex items-center gap-2 border-r border-line bg-surface px-3 text-left text-[12px] hover:bg-paper`}
        aria-label={`к${b.room.index} место ${b.bed.index}${b.isDirty ? ", нужна уборка" : ""}: открыть карточку места, чтобы забронировать`}>
        <span className="tnum text-muted">к{b.room.index}</span>
        <span className="font-medium">место {b.bed.index}</span>
        {b.isDirty && <span className="ml-auto rounded-full bg-dirty-tint px-1.5 text-[10px] font-semibold text-dirty">уборка</span>}
      </button>
      <div onClick={bookFromDay} title="Нажмите на свободный день, чтобы забронировать"
        className={`relative flex-1 cursor-cell ${TRACK_MIN} bg-[linear-gradient(to_right,var(--color-line)_1px,transparent_1px)] bg-[length:calc(100%/var(--days))_100%] opacity-100`}>
        {period && <PeriodBand first={first} days={days} period={period} />}
        {todayIdx >= 0 && todayIdx < days && (
          <span aria-hidden className="pointer-events-none absolute inset-y-0 w-[2px] bg-ink/70" style={{ left: `${(todayIdx / days) * 100}%` }} />
        )}
        {visible.map((i) => (
          <TimelineBar key={`${i.kind}-${i.id}`} interval={i} first={first} days={days} today={today} data={data} bed={b}
            onOpen={() => (i.kind === "stay" ? openResident(data.stays.find((s) => s.id === i.id)?.residentId ?? null) : openBed(b.bed.id))} />
        ))}
      </div>
    </div>
  );
}

function PeriodBand({ first, days, period }: { first: ISODate; days: number; period: Period }) {
  const s = Math.max(0, daysBetween(first, period.start));
  const e = period.end === null ? days : Math.min(days, daysBetween(first, period.end));
  if (e <= 0 || s >= days) return null;
  return <span aria-hidden className="pointer-events-none absolute inset-y-0 border-x border-booked/50 bg-booked-tint/50" style={{ left: `${(s / days) * 100}%`, width: `${((e - s) / days) * 100}%` }} />;
}
