"use client";

import { CalendarSearch, Wrench, X } from "lucide-react";
import { useDormData } from "@/components/app/DormProvider";
import { BedPip } from "@/components/ui/BedPip";
import { Segmented } from "@/components/ui/Segmented";
import { addMonthsISO } from "@/lib/domain/dates";
import type { StatusCounts } from "@/lib/domain/selectors";
import { FLAGS, STATUS } from "@/lib/status";
import type { BedStatus } from "@/lib/types";
import { CAP_FILTERS, STATUS_FILTERS, type BoardFilters, type CapFilter, type StatusFilter } from "./use-board-filters";

const OCCUPANCY: BedStatus[] = ["free", "booked", "busy", "leaving", "blocked"];

function filterLabel(s: StatusFilter): string {
  if (s === "all") return "Все места";
  if (s === "debt" || s === "dirty" || s === "repair") return FLAGS[s].label;
  return STATUS[s].label;
}

function filterDot(s: StatusFilter): string | undefined {
  if (s === "all") return undefined;
  if (s === "debt" || s === "dirty" || s === "repair") return FLAGS[s].marker;
  return STATUS[s].fill;
}

const QUICK_TERMS = [1, 3, 6] as const;

export function BoardToolbar({ f, counts, matching }: { f: BoardFilters; counts: StatusCounts | undefined; matching: number }) {
  const { data, idx, today } = useDormData();
  const start = f.from || today;

  return (
    // minmax(0,1fr): grid items default to min-width:auto and would widen the page on phones
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* The building view shows every building at once; one building has nothing to choose. */}
        {f.view === "building" ? (
          <span className="text-[13px] text-muted">
            {data.buildings.length > 3
              ? `${data.buildings.slice(0, 2).map((b) => b.address).join(" · ")} и ещё ${data.buildings.length - 2}`
              : data.buildings.map((b) => b.address).join(" · ")}
          </span>
        ) : data.buildings.length > 1 ? (
          <Segmented label="Корпус" value={f.building.id} onChange={(v) => f.setBuilding(v)}
            options={data.buildings.map((b) => ({ value: b.id, label: b.name, count: idx.countsByBuilding.get(b.id)?.free }))} />
        ) : (
          <span className="text-[13px] text-muted">{f.building.address}</span>
        )}
        <Segmented look="track" label="Вид шахматки" value={f.view} onChange={f.setView} className="w-full sm:w-auto"
          options={[{ value: "plan", label: "План · сейчас" }, { value: "calendar", label: "Календарь · даты" }, { value: "building", label: "Здание" }]} />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segmented<StatusFilter> label="Статус" value={f.status} onChange={f.setStatus}
          options={STATUS_FILTERS.map((s) => ({
            value: s,
            label: filterLabel(s),
            count: s === "all" ? counts?.total : counts?.[s],
            dot: filterDot(s),
          }))} />
        <Segmented<CapFilter> label="Комната" value={f.cap} onChange={f.setCap}
          options={CAP_FILTERS.map((c) => ({ value: c, label: c === "all" ? "Любая комната" : `${c}-мест.` }))} />
      </div>

      {/* Scenario 1: find a bed that is free for the whole period. */}
      {/* min-w-0: a <fieldset> defaults to min-inline-size: min-content, which stops it wrapping */}
      <fieldset className="flex min-w-0 flex-wrap items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-[13px]">
        <legend className="sr-only">Найти место на срок</legend>
        <CalendarSearch size={16} className="text-muted" aria-hidden />
        <span className="font-medium">Свободно на срок</span>
        <label className="flex items-center gap-1.5">
          <span className="text-muted">с</span>
          <input type="date" min={today} value={f.from} onChange={(e) => f.setPeriod(e.target.value, f.until)}
            className="h-8 rounded-sm border border-line bg-white px-2 text-[13px] outline-none focus:border-ink" />
        </label>
        <label className="flex items-center gap-1.5">
          <span className="text-muted">выезд</span>
          <input type="date" min={start} value={f.until} onChange={(e) => f.setPeriod(f.from || today, e.target.value)}
            className="h-8 rounded-sm border border-line bg-white px-2 text-[13px] outline-none focus:border-ink" />
        </label>
        <span className="flex gap-1" role="group" aria-label="Быстрый срок">
          {QUICK_TERMS.map((m) => (
            <button key={m} type="button" onClick={() => f.setPeriod(start, addMonthsISO(start, m))}
              className="h-8 rounded-sm border border-line px-2.5 font-medium text-ink-2 hover:border-line-strong">
              {m} мес
            </button>
          ))}
        </span>
        {f.period ? (
          <>
            <span className="ml-auto text-ink-2" aria-live="polite">Подходит <b className="tnum text-ink">{matching}</b> мест</span>
            <button type="button" onClick={f.clearPeriod} aria-label="Сбросить срок" className="grid size-8 place-items-center rounded-sm text-muted hover:bg-paper-2 hover:text-ink">
              <X size={15} />
            </button>
          </>
        ) : (
          <span className="ml-auto text-muted">Покажет места без проживаний, броней и ремонтов на весь срок</span>
        )}
      </fieldset>
    </div>
  );
}

/** Every state is named and has a shape, so nothing relies on colour alone. */
export function BoardLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-ink-2" aria-label="Легенда">
      {OCCUPANCY.map((s) => (
        <li key={s} className="inline-flex items-center gap-1.5" title={`${STATUS[s].means}. ${STATUS[s].source}.`}>
          <BedPip status={s} className="h-3 w-5" />
          {STATUS[s].label}
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5" title={`${FLAGS.debt.means}. ${FLAGS.debt.source}.`}>
        <BedPip status="busy" hasDebt className="h-3 w-5" />
        {FLAGS.debt.label} <span className="text-muted">· полоса</span>
      </li>
      <li className="inline-flex items-center gap-1.5" title={`${FLAGS.dirty.means}. ${FLAGS.dirty.source}.`}>
        <BedPip status="free" isDirty className="h-3 w-5" />
        {FLAGS.dirty.label} <span className="text-muted">· уголок</span>
      </li>
      <li className="inline-flex items-center gap-1.5" title={`${FLAGS.repair.means}. ${FLAGS.repair.source}.`}>
        <Wrench size={13} className="text-repair" aria-hidden />
        {FLAGS.repair.label} <span className="text-muted">· ключ</span>
      </li>
    </ul>
  );
}
