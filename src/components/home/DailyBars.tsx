"use client";

import { cn } from "@/lib/cn";
import { useState } from "react";
import { dateDay, money, moneyShort } from "@/lib/format";
import type { ISODate } from "@/lib/types";

type Props = { series: { date: ISODate; amount: number }[]; today: ISODate };

const H = 120;
const BAR_MAX = 24;
const GAP = 2;

/**
 * Single-series column chart of daily receipts. No legend (the card title
 * names it); every column is a focusable hit target with its own tooltip.
 */
export function DailyBars({ series, today }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...series.map((d) => d.amount));
  const tick = niceTick(max);
  const active = hover !== null ? series[hover] : null;

  return (
    <figure className="relative">
      <figcaption className="sr-only">Поступления по дням за 30 дней</figcaption>
      <div className="relative" style={{ height: H }}>
        {/* recessive hairline grid + one clean tick */}
        <div className="absolute inset-x-0 bottom-0 border-t border-line" />
        <div className="absolute inset-x-0 border-t border-line/70" style={{ bottom: (tick / max) * H }}>
          <span className="tnum absolute -top-4 left-0 text-[10px] text-faint">{moneyShort(tick)}</span>
        </div>
        <div className="absolute inset-0 flex items-end" style={{ gap: GAP }} onPointerLeave={() => setHover(null)}>
          {series.map((d, i) => {
            const h = d.amount ? Math.max(3, (d.amount / max) * H) : 0;
            const isToday = d.date === today;
            return (
              <button key={d.date} type="button"
                aria-label={`${dateDay(d.date)}: ${money(d.amount)}`}
                onPointerEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                className="group flex h-full min-w-0 flex-1 items-end justify-center focus-visible:outline-offset-0">
                <span className={cn("block w-full rounded-t-[4px] transition-colors", hover === i || isToday ? "bg-ink" : "bg-ink-2/35")}
                  style={{ height: h, maxWidth: BAR_MAX }} />
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-faint">
        <span>{dateDay(series[0].date)}</span>
        <span>сегодня</span>
      </div>
      {active && hover !== null && (
        <div className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-sm bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-paper shadow-float"
          style={{ left: `${((hover + 0.5) / series.length) * 100}%` }}>
          <div className="font-semibold">{money(active.amount)}</div>
          <div className="text-paper/60">{dateDay(active.date)}</div>
        </div>
      )}
    </figure>
  );
}

/** Round the grid line to a clean value below the max: 1/2/5 × 10^n. */
function niceTick(max: number): number {
  const target = max * 0.66;
  const pow = 10 ** Math.floor(Math.log10(target));
  const step = [5, 2, 1].map((m) => m * pow).find((v) => v <= target) ?? pow;
  return Math.floor(target / step) * step;
}
