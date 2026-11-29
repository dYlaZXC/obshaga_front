"use client";

import { ChevronLeft, ChevronRight, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/cn";
import type { SceneTime } from "./facade-theme";

export function TimeToggle({ time, onChange }: { time: SceneTime; onChange: (t: SceneTime) => void }) {
  const options = [
    { value: "day" as const, label: "День", Icon: Sun },
    { value: "evening" as const, label: "Вечер", Icon: Moon },
  ];
  const isDay = time === "day";
  return (
    <div role="group" aria-label="Время суток на макете"
      className={cn(
        "flex shrink-0 gap-0.5 rounded-full border p-0.5 shadow-card backdrop-blur",
        isDay ? "border-line bg-surface/80" : "border-white/15 bg-white/10",
      )}>
      {options.map(({ value, label, Icon }) => {
        const isOn = time === value;
        return (
          <button key={value} type="button" aria-pressed={isOn} onClick={() => onChange(value)}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium sm:px-3 transition-colors duration-(--duration-fast)",
              isOn ? (isDay ? "bg-ink text-paper" : "bg-white text-ink") : isDay ? "text-ink-2 hover:bg-paper-2" : "text-white/75 hover:bg-white/10",
            )}>
            <Icon className="size-3.5" aria-hidden /><span className="max-sm:sr-only">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

type StripBuilding = { id: string; name: string; count: number };

/**
 * Every building of the property with its free (or matching) count, grouped
 * by page; the page on screen is highlighted. Shown when not all fit.
 */
export function BuildingStrip({ pages, current, onPick, time, isFiltered }: {
  pages: StripBuilding[][]; current: number; onPick: (page: number) => void; time: SceneTime; isFiltered: boolean;
}) {
  const isDay = time === "day";
  return (
    <nav aria-label="Корпуса на макете" className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
      <ul className="flex w-max items-center gap-2">
        {pages.map((page, i) => {
          const isOn = i === current;
          return (
            <li key={page[0].id}>
              <button type="button" onClick={() => onPick(i)} aria-current={isOn ? "true" : undefined}
                aria-label={`${page.map((b) => b.name).join(", ")}: ${isFiltered ? "подходит" : "свободно"} ${page.map((b) => b.count).join(", ")}`}
                className={cn(
                  "flex items-center gap-px rounded-full border p-0.5 text-xs shadow-card backdrop-blur transition-colors duration-(--duration-fast)",
                  isDay ? "border-line bg-surface/80" : "border-white/15 bg-white/10",
                  isOn ? (isDay ? "border-ink" : "border-white") : isDay ? "hover:bg-surface" : "hover:bg-white/20",
                )}>
                {page.map((b) => (
                  <span key={b.id} className={cn(
                    "flex items-center gap-1.5 rounded-full px-2.5 py-1 whitespace-nowrap",
                    isOn ? (isDay ? "bg-ink text-paper" : "bg-white text-ink") : isDay ? "text-ink-2" : "text-white/80",
                  )}>
                    {b.name}<b className="tnum font-semibold">{b.count}</b>
                  </span>
                ))}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function PageArrow({ dir, time, isDisabled, onClick }: { dir: "prev" | "next"; time: SceneTime; isDisabled: boolean; onClick: () => void }) {
  const Icon = dir === "prev" ? ChevronLeft : ChevronRight;
  const isDay = time === "day";
  return (
    <button type="button" onClick={onClick} disabled={isDisabled}
      aria-label={dir === "prev" ? "Предыдущие корпуса" : "Следующие корпуса"}
      className={cn(
        "absolute top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full border shadow-float backdrop-blur transition-[opacity,transform] duration-(--duration-fast)",
        "hover:scale-105 active:scale-95 disabled:pointer-events-none disabled:opacity-0",
        dir === "prev" ? "left-3" : "right-3",
        isDay ? "border-line bg-surface/90 text-ink" : "border-white/20 bg-white/15 text-white",
      )}>
      <Icon className="size-5" aria-hidden />
    </button>
  );
}
