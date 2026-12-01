"use client";

import { Wrench } from "lucide-react";
import { useState } from "react";
import { BedPip } from "@/components/ui/BedPip";
import { cn } from "@/lib/cn";
import { countMatching, isMatch, sampleBuilding, type Filter, type SampleApartment } from "@/lib/landing/sample";
import { STATUS } from "@/lib/status";
import { GenderMark } from "./sample-ui";

/**
 * «Шахматка, которую можно потрогать»: the board's own filters and flat card
 * on a fictional building. Filters fade the rest out, as in the app.
 */

const BUILDING = sampleBuilding(6, 4, 23);

const FILTERS: { value: Filter; label: string; dot: string }[] = [
  { value: "all", label: "Все места", dot: "bg-ink" },
  { value: "free", label: "Свободно", dot: "bg-free" },
  { value: "booked", label: "Бронь", dot: "bg-booked" },
  { value: "leaving", label: "Скоро выезд", dot: "bg-leaving" },
  { value: "debt", label: "Долг", dot: "bg-debt" },
  { value: "dirty", label: "Нужна уборка", dot: "bg-dirty" },
  { value: "repair", label: "Нужен ремонт", dot: "bg-repair" },
];

/** Starts on a flat with something to see: a debt and a departure. */
const FIRST = BUILDING.flat().find((a) => a.rooms.flat().some((b) => b.hasDebt) && a.rooms.flat().some((b) => b.status === "leaving")) ?? BUILDING[0][0];

export function BoardPlayground() {
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<SampleApartment>(FIRST);

  return (
    <section id="board" aria-labelledby="board-title" className="scroll-mt-20 border-y border-line bg-surface">
      <div className="mx-auto max-w-[1320px] px-5 py-24 md:px-8 lg:py-28">
        <div className="reveal grid gap-4 md:grid-cols-2 md:items-end">
          <h2 id="board-title" className="display text-[clamp(1.9rem,1.1rem+2.4vw,3.3rem)] leading-[1.05] font-medium">Шахматка, которую можно потрогать</h2>
          <p className="max-w-md text-[16px] leading-relaxed text-ink-2 md:justify-self-end">
            Включите фильтр — остальные места побледнеют. Нажмите на квартиру, чтобы открыть её карточку.
          </p>
        </div>

        <div role="group" aria-label="Фильтр шахматки" className="mt-10 flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            const isOn = filter === f.value;
            return (
              <button key={f.value} type="button" aria-pressed={isOn} onClick={() => setFilter(f.value)}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13.5px] font-medium transition-[background-color,border-color,color] duration-(--duration-fast)",
                  isOn ? "border-ink bg-ink text-paper" : "border-line bg-paper/60 text-ink-2 hover:border-line-strong hover:text-ink",
                )}>
                <span className={cn("size-2 rounded-full", f.dot)} aria-hidden />
                {f.label}
                <span className={cn("tnum text-[12px]", isOn ? "text-paper/70" : "text-muted")}>{countMatching(BUILDING, f.value)}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="rounded-xl border border-line bg-paper/50 p-3 sm:p-5">
            <div className="grid gap-2">
              {BUILDING.map((row) => (
                <div key={row[0].floor} className="flex gap-2">
                  <div className="grid w-7 shrink-0 place-items-center rounded-md bg-paper-2 text-[12px] font-semibold text-muted">{row[0].floor}</div>
                  {row.map((apt) => {
                    const isSelected = apt.number === selected.number;
                    const hasMatch = filter === "all" || apt.rooms.flat().some((b) => isMatch(b, apt, filter));
                    return (
                      <button key={apt.number} type="button" onClick={() => setSelected(apt)} aria-pressed={isSelected}
                        aria-label={`Квартира ${apt.number}, ${apt.floor} этаж`}
                        className={cn(
                          "min-w-0 flex-1 rounded-md border bg-surface px-2 py-2 text-left transition-[border-color,box-shadow,opacity] duration-(--duration-fast) hover:shadow-card sm:px-2.5",
                          isSelected ? "border-ink ring-1 ring-ink" : apt.needsRepair && filter === "repair" ? "border-repair" : "border-line hover:border-line-strong",
                          !hasMatch && "opacity-60",
                        )}>
                        <span className="mb-1.5 flex items-center justify-between gap-1 text-[11.5px] font-semibold">
                          <span className="tnum">кв. {apt.number}</span>
                          <span className="flex items-center gap-1">
                            {apt.needsRepair && <Wrench size={11} className="text-repair" aria-hidden />}
                            <GenderMark gender={apt.gender} />
                          </span>
                        </span>
                        <span className="grid gap-[3px]">
                          {apt.rooms.map((room, r) => (
                            <span key={r} className="flex gap-[3px]">
                              {room.map((bed, b) => (
                                <BedPip key={b} status={bed.status} hasDebt={bed.hasDebt} isDirty={bed.isDirty}
                                  isDim={filter !== "all" && !isMatch(bed, apt, filter)} className="h-3.5 w-[clamp(7px,1.5vw,16px)]" />
                              ))}
                            </span>
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          <ApartmentCard apt={selected} />
        </div>
        <p className="mt-3 text-[12px] text-faint">Пример с условными данными</p>
      </div>
    </section>
  );
}

function ApartmentCard({ apt }: { apt: SampleApartment }) {
  return (
    <aside aria-live="polite" className="self-start rounded-xl border border-line bg-surface p-5 shadow-float lg:sticky lg:top-24">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[19px] font-semibold">Квартира {apt.number}</h3>
        <span className="text-[13px] text-muted">{apt.floor} этаж · {apt.gender === "Ж" ? "женская" : "мужская"}</span>
      </div>
      {apt.needsRepair && (
        <p className="mt-3 flex items-center gap-2 rounded-md bg-repair-tint px-3 py-2 text-[13px] text-repair">
          <Wrench size={14} aria-hidden />Нужен ремонт: шатается кровать в комнате 1
        </p>
      )}
      <ol className="mt-4 grid gap-4">
        {apt.rooms.map((room, r) => (
          <li key={r}>
            <div className="eyebrow mb-1.5">Комната {r + 1} · {room.length}-местная</div>
            <ul className="grid gap-1.5">
              {room.map((bed, b) => (
                <li key={b} className="flex items-center gap-2.5 text-[13.5px]">
                  <BedPip status={bed.status} hasDebt={bed.hasDebt} isDirty={bed.isDirty} className="h-4 w-3 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{bed.resident ?? STATUS[bed.status].label}</span>
                    <span className={cn("block truncate text-[12px]", bed.hasDebt ? "text-debt" : "text-muted")}>{bed.note}</span>
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </aside>
  );
}
