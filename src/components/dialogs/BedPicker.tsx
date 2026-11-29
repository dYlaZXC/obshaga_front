"use client";

import { cn } from "@/lib/cn";
import { Check } from "lucide-react";
import { useMemo, useState } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { Segmented } from "@/components/ui/Segmented";
import { dateDay, money } from "@/lib/format";
import type { BedView } from "@/lib/domain/selectors";
import type { Gender } from "@/lib/types";
import { freeForPeriod, type Period } from "@/lib/domain/availability";

const PAGE = 24;
type Cap = "all" | "2" | "3" | "4" | "5";

type Props = {
  value: string | null;
  onChange: (bed: BedView) => void;
  /** Only apartments of this gender. `null` = any. */
  gender: Gender | null;
  /** Hide this bed (the resident's current one when moving). */
  excludeBedId?: string;
  /** Only beds free for the whole period (no stay, booking or block in it). Default: from today, open-ended. */
  period?: Period | null;
};

export function BedPicker({ value, onChange, gender, excludeBedId, period }: Props) {
  const { data, idx, today } = useDormData();
  const spanStart = period?.start ?? today;
  const spanEnd = period?.end ?? null;
  const span: Period = { start: spanStart, end: spanEnd };
  const free = useMemo(() => freeForPeriod(data, { start: spanStart, end: spanEnd }, today), [data, spanStart, spanEnd, today]);
  const [building, setBuilding] = useState<string>("all");
  const [cap, setCap] = useState<Cap>("all");
  const [g, setG] = useState<Gender | "all">(gender ?? "all");
  const [limit, setLimit] = useState(PAGE);
  const genderFilter = gender ?? (g === "all" ? null : g);

  const beds = useMemo(
    () =>
      idx.beds.filter(
        (b) =>
          free.has(b.bed.id) &&
          b.bed.id !== excludeBedId &&
          (building === "all" || b.building.id === building) &&
          (cap === "all" || b.room.capacity === Number(cap)) &&
          (!genderFilter || b.apartment.gender === genderFilter),
      ),
    [idx.beds, free, excludeBedId, building, cap, genderFilter],
  );

  return (
    <div className="grid gap-3">
      <Segmented
        label="Корпус"
        value={building}
        onChange={(v) => { setBuilding(v); setLimit(PAGE); }}
        options={[{ value: "all", label: "Все корпуса" }, ...data.buildings.map((b) => ({ value: b.id, label: b.name }))]}
      />
      <div className="flex flex-wrap gap-2">
        <Segmented<Cap>
          label="Комната"
          value={cap}
          onChange={(v) => { setCap(v); setLimit(PAGE); }}
          options={[{ value: "all", label: "Любая" }, ...(["2", "3", "4", "5"] as const).map((c) => ({ value: c, label: `${c}-мест.` }))]}
        />
        {gender === null && (
          <Segmented<Gender | "all">
            label="Пол"
            value={g}
            onChange={setG}
            options={[{ value: "all", label: "Все" }, { value: "f", label: "Жен." }, { value: "m", label: "Муж." }]}
          />
        )}
      </div>

      <p className="text-xs text-muted">
        Свободно на весь срок: <span className="tnum font-medium text-ink">{beds.length}</span>
        {b2s(span)}
      </p>

      <ul className="grid gap-1.5" role="listbox" aria-label="Свободные места">
        {beds.slice(0, limit).map((b) => {
          const isSelected = b.bed.id === value;
          return (
            <li key={b.bed.id}>
              <button
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => onChange(b)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors",
                  isSelected ? "border-ink bg-ink text-paper" : "border-line bg-white hover:border-line-strong",
                )}
              >
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-sm text-xs font-semibold", isSelected ? "bg-paper/15" : b.status === "booked" ? "bg-booked-tint text-booked" : "bg-free-tint text-free")}>
                  {isSelected ? <Check size={16} /> : `${b.room.capacity}м`}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">
                    {b.building.short} · кв. {b.apartment.number} · комн. {b.room.index} · место {b.bed.index}
                  </span>
                  <span className={cn("block text-xs", isSelected ? "text-paper/60" : "text-muted")}>
                    {b.apartment.floor} этаж · подъезд {b.apartment.entrance} · {b.apartment.gender === "f" ? "женская" : "мужская"}
                    {b.booking ? ` · бронь ${b.booking.fullName}` : ""}
                  </span>
                </span>
                <span className="tnum shrink-0 text-sm font-medium">{money(b.room.price)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {beds.length === 0 && <p className="py-6 text-center text-sm text-muted">Под выбранные условия мест нет</p>}
      {beds.length > limit && (
        <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="h-10 rounded-md text-sm font-medium text-ink-2 hover:bg-paper-2">
          Показать ещё {Math.min(PAGE, beds.length - limit)}
        </button>
      )}
    </div>
  );
}

function b2s(p: Period): string {
  return ` · с ${dateDay(p.start)}${p.end ? ` до ${dateDay(p.end)}` : ", без срока"}`;
}
