"use client";

import { Check, Sparkles, Wrench } from "lucide-react";
import { useState } from "react";
import { BedPip } from "@/components/ui/BedPip";
import { cn } from "@/lib/cn";

/**
 * «Уборка и ремонт»: the flat's inventory card from the app. Mark a thing as
 * broken and the flat gets the wrench the board filters by.
 */

type Condition = "ok" | "damaged" | "repair" | "missing";

const CONDITIONS: { value: Condition; label: string }[] = [
  { value: "ok", label: "В порядке" },
  { value: "damaged", label: "Повреждено" },
  { value: "repair", label: "Нужен ремонт" },
  { value: "missing", label: "Нет на месте" },
];

const START: { id: string; group: string; name: string; qty: number; condition: Condition }[] = [
  { id: "bed", group: "Комната 1", name: "Кровать", qty: 2, condition: "ok" },
  { id: "mattress", group: "Комната 1", name: "Матрас", qty: 2, condition: "ok" },
  { id: "wardrobe", group: "Комната 1", name: "Шкаф", qty: 1, condition: "repair" },
  { id: "desk", group: "Комната 1", name: "Стол", qty: 1, condition: "ok" },
  { id: "fridge", group: "Общее в квартире", name: "Холодильник", qty: 1, condition: "ok" },
  { id: "washer", group: "Общее в квартире", name: "Стиральная машина", qty: 1, condition: "ok" },
];

const POINTS = [
  { icon: Sparkles, text: "После выезда место само получает отметку «Нужна уборка». Убрали — одна кнопка." },
  { icon: Wrench, text: "Сломанная вещь — и квартира видна на шахматке в фильтре «Нужен ремонт»." },
  { icon: Check, text: "Наборы инвентаря добавляются во все комнаты корпуса сразу, а не вручную." },
];

export function CareSection() {
  const [items, setItems] = useState(START);
  const broken = items.filter((i) => i.condition !== "ok").length;
  const groups = [...new Set(items.map((i) => i.group))];
  const setCondition = (id: string, condition: Condition) => setItems((list) => list.map((i) => (i.id === id ? { ...i, condition } : i)));

  return (
    <section aria-labelledby="care-title" className="border-y border-line bg-surface">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-5 py-24 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14 lg:py-28">
        <div className="reveal">
          <h2 id="care-title" className="display text-[clamp(1.9rem,1.1rem+2.4vw,3.3rem)] leading-[1.05] font-medium">Уборка и ремонт</h2>
          <p className="mt-5 max-w-md text-[16px] leading-relaxed text-ink-2">
            Комната, в которой что-то сломано, не потеряется. Попробуйте: поменяйте состояние любой вещи.
          </p>
          <ul className="mt-8 grid gap-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex gap-3 text-[15px] leading-relaxed">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-paper-2" aria-hidden><Icon size={15} /></span>
                <span className="pt-1 text-ink-2">{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid content-start gap-4">
          <div className="flex items-center gap-4 rounded-xl border border-line bg-paper/50 p-4">
            <div className={cn("rounded-md border bg-surface px-2.5 py-2 transition-colors duration-(--duration-normal)", broken ? "border-repair" : "border-line")}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-[11.5px] font-semibold">
                <span>кв. 10</span>
                <Wrench size={11} className={cn("text-repair transition-opacity duration-(--duration-normal)", !broken && "opacity-0")} aria-hidden />
              </div>
              <div className="flex gap-[3px]"><BedPip status="busy" className="h-3.5 w-3" /><BedPip status="busy" className="h-3.5 w-3" /></div>
            </div>
            <p aria-live="polite" className="text-[14px]">
              {broken
                ? <span className="font-medium text-repair">На шахматке: «Нужен ремонт» · {broken}</span>
                : <span className="text-muted">Всё в порядке — ключа на квартире нет</span>}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface shadow-float">
            <div className="flex items-baseline justify-between border-b border-line px-5 py-3">
              <h3 className="text-[15px] font-semibold">Инвентарь · кв. 10</h3>
              <span className={cn("text-[12.5px]", broken ? "font-medium text-repair" : "text-muted")}>{broken ? `требует внимания: ${broken}` : "всё в порядке"}</span>
            </div>
            {groups.map((g) => (
              <div key={g} className="border-b border-line px-5 py-3 last:border-0">
                <div className="eyebrow mb-2">{g}</div>
                <ul className="grid gap-1.5">
                  {items.filter((i) => i.group === g).map((i) => (
                    <li key={i.id} className={cn("flex items-center gap-3 rounded-sm transition-colors duration-(--duration-fast)", i.condition !== "ok" && "-mx-2 bg-repair-tint/60 px-2 py-1")}>
                      <label htmlFor={`care-${i.id}`} className="min-w-0 flex-1 truncate text-[14px]">
                        {i.name}{i.qty > 1 && <span className="tnum text-muted"> × {i.qty}</span>}
                      </label>
                      <select id={`care-${i.id}`} value={i.condition} onChange={(e) => setCondition(i.id, e.target.value as Condition)}
                        className={cn("h-8 rounded-sm border bg-surface px-2 text-[13px] focus-visible:outline-2 focus-visible:outline-booked",
                          i.condition !== "ok" ? "border-repair/40 text-repair" : "border-line-strong text-ink")}>
                        {CONDITIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                      </select>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
