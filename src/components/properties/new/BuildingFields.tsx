"use client";

import { Copy, Trash2 } from "lucide-react";
import { Field, Input, Select } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import { planBuilding } from "@/lib/domain/property-actions";
import { BEDS, countLabel } from "@/lib/format";
import { parseRooms, ROOM_PRESETS, toBuildingInput, type BuildingForm } from "./form-model";

type Props = {
  value: BuildingForm;
  index: number;
  onChange: (next: BuildingForm) => void;
  onDuplicate: () => void;
  onRemove: (() => void) | null;
};

const num = { inputMode: "numeric" as const, pattern: "[0-9]*", className: "tnum" };

/** One building of the new property: where it is and its shape. */
export function BuildingFields({ value: b, index, onChange, onDuplicate, onRemove }: Props) {
  const set = <K extends keyof BuildingForm>(k: K, v: BuildingForm[K]) => onChange({ ...b, [k]: v });
  const input = toBuildingInput(b);
  const plan = Number.isFinite(input.floors * input.entrances * input.aptsPerFloor) ? planBuilding(input) : null;
  const rooms = parseRooms(b.rooms);
  const id = `bld-${b.key}`;

  return (
    <fieldset aria-labelledby={`${id}-title`} className="min-w-0 rounded-lg border border-line bg-surface shadow-card">
      <header className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <span className="grid size-6 place-items-center rounded-full bg-ink text-[11px] font-semibold text-paper tnum" aria-hidden>{index + 1}</span>
        <h3 id={`${id}-title`} className="min-w-0 flex-1 truncate text-[14px] font-semibold">{b.name.trim() || `Корпус ${index + 1}`}</h3>
        {plan && plan.beds > 0 && (
          <span className="hidden text-xs text-muted sm:inline">{plan.apartments} кв. · {countLabel(plan.beds, BEDS)}</span>
        )}
        <button type="button" onClick={onDuplicate} aria-label={`Добавить копию: ${b.name || `Корпус ${index + 1}`}`}
          className="grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-paper-2 hover:text-ink">
          <Copy size={15} aria-hidden />
        </button>
        {onRemove && (
          <button type="button" onClick={onRemove} aria-label={`Убрать ${b.name || `корпус ${index + 1}`}`}
            className="grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-debt-tint hover:text-debt">
            <Trash2 size={15} aria-hidden />
          </button>
        )}
      </header>

      <div className="grid gap-4 p-4 sm:grid-cols-2">
        <Field label="Название">
          <Input value={b.name} onChange={(e) => set("name", e.target.value)} maxLength={60} />
        </Field>
        <Field label="Адрес">
          <Input value={b.address} onChange={(e) => set("address", e.target.value)} placeholder="ул. Сатпаева, 12" maxLength={120} />
        </Field>

        <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-3">
          <Field label="Этажей">
            <Input {...num} value={b.floors} onChange={(e) => set("floors", e.target.value)} />
          </Field>
          <Field label="Подъездов">
            <Input {...num} value={b.entrances} onChange={(e) => set("entrances", e.target.value)} />
          </Field>
          <Field label="Квартир на этаже" hint="в каждом подъезде" className="col-span-2 sm:col-span-1">
            <Input {...num} value={b.aptsPerFloor} onChange={(e) => set("aptsPerFloor", e.target.value)} />
          </Field>
        </div>

        <Field label="Квартиры начинаются">
          <Select value={b.firstFloor} onChange={(e) => set("firstFloor", e.target.value as BuildingForm["firstFloor"])}>
            <option value="2">со 2 этажа — на 1-м вестибюль</option>
            <option value="1">с 1 этажа</option>
          </Select>
        </Field>
        <Field label="Кто живёт">
          <Select value={b.gender} onChange={(e) => set("gender", e.target.value as BuildingForm["gender"])}>
            <option value="m">Мужские квартиры</option>
            <option value="f">Женские квартиры</option>
            <option value="by-floor">Чередовать по этажам</option>
          </Select>
        </Field>

        <div className="sm:col-span-2">
          <Field label="Комнаты в квартире" hint="Сколько мест в каждой комнате, через запятую. Цены — ниже.">
            <Input value={b.rooms} onChange={(e) => set("rooms", e.target.value)} className="tnum" />
          </Field>
          <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Частые планировки">
            {ROOM_PRESETS.map((p) => {
              const isOn = parseRooms(p).join() === rooms.join();
              return (
                <button key={p} type="button" aria-pressed={isOn} onClick={() => set("rooms", p)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs transition-colors tnum",
                    isOn ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink-2 hover:border-line-strong",
                  )}>
                  {parseRooms(p).length} комн. · {p.replace(/, /g, "+")}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </fieldset>
  );
}
