"use client";

import { useState } from "react";
import type { Month } from "@/lib/domain/analytics";
import { money, moneyShort } from "@/lib/format";
import { monthLong, monthShort, niceTicks, type Series } from "./chart-kit";

const H = 220;
const BAR_MAX = 24;
const GAP = 2;

type Props = { months: Month[]; series: Series[]; label: string };

/**
 * Money per month, one stacked column per month, one segment per property.
 * Segments are split by a 2px surface gap; only the top one is rounded.
 * Each column is a focusable hit target with a tooltip listing every property.
 */
export function StackedColumns({ months, series, label }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const totals = months.map((_, i) => series.reduce((s, x) => s + (x.values[i] ?? 0), 0));
  const ticks = niceTicks(Math.max(1, ...totals));
  const top = ticks[ticks.length - 1] || 1;
  const last = months.length - 1;

  return (
    <figure className="relative" aria-label={label}>
      <div className="relative ml-12" style={{ height: H }}>
        {ticks.map((t) => (
          <div key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: (t / top) * H, opacity: t ? 0.7 : 1 }}>
            <span className="tnum absolute -left-12 w-10 -translate-y-1/2 text-right text-[10.5px] text-faint">{t ? moneyShort(t).replace(/\s₸$/, "") : "0"}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex items-end" onPointerLeave={() => setActive(null)}>
          {months.map((m, i) => {
            const parts = series.filter((s) => (s.values[i] ?? 0) > 0);
            const summary = series.map((s) => `${s.name}: ${money(s.values[i] ?? 0)}`).join("; ");
            return (
              <button key={m} type="button" aria-label={`${monthLong(m)}: всего ${money(totals[i])}. ${summary}`}
                onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
                className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end focus-visible:outline-offset-0">
                {i === last && totals[i] > 0 && (
                  <span className="tnum mb-1 text-[11px] font-semibold whitespace-nowrap text-ink-2">{moneyShort(totals[i])}</span>
                )}
                <span className="flex w-full flex-col-reverse transition-opacity" style={{ maxWidth: BAR_MAX, gap: GAP, opacity: active === null || active === i ? 1 : 0.55 }}>
                  {parts.map((s, k) => (
                    <span key={s.id} className={k === parts.length - 1 ? "block rounded-t-[4px]" : "block"}
                      style={{ background: s.color, height: Math.max(2, ((s.values[i] ?? 0) / top) * H - GAP) }} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-2 ml-12 flex">
        {months.map((m) => <span key={m} className="flex-1 text-center text-[10.5px] text-faint">{monthShort(m)}</span>)}
      </div>

      {active !== null && (
        <div className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-sm bg-ink px-3 py-2 text-xs whitespace-nowrap text-paper shadow-float"
          style={{ left: `calc(3rem + (100% - 3rem) * ${(active + 0.5) / months.length})` }}>
          <div className="mb-1 text-paper/60">{monthLong(months[active])}</div>
          {series.map((s) => (
            <div key={s.id} className="flex items-center gap-2">
              <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: s.color }} />
              <b className="tnum">{money(s.values[active] ?? 0)}</b>
              <span className="text-paper/70">{s.name}</span>
            </div>
          ))}
          <div className="mt-1 border-t border-paper/15 pt-1"><b className="tnum">{money(totals[active])}</b> <span className="text-paper/70">всего</span></div>
        </div>
      )}
    </figure>
  );
}
