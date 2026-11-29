"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Month } from "@/lib/domain/analytics";
import { monthLong, monthShort, pct, useWidth, type Series } from "./chart-kit";

const H = 240;
const M = { top: 12, right: 52, bottom: 26, left: 40 };
const TICKS = [0, 0.25, 0.5, 0.75, 1];
/** End labels closer than this would collide — then the legend + tooltip carry them. */
const LABEL_GAP = 14;

type Props = { months: Month[]; series: Series[]; label: string };

/**
 * Rates (0…1) over months, one line per property. A crosshair snaps to the
 * nearest month; arrow keys move it for keyboard users.
 */
export function LineChart({ months, series, label }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const n = months.length;
  const plotW = Math.max(0, width - M.left - M.right);
  const plotH = H - M.top - M.bottom;
  const x = (i: number) => M.left + (n > 1 ? (i / (n - 1)) * plotW : plotW / 2);
  const y = (v: number) => M.top + (1 - Math.min(1, Math.max(0, v))) * plotH;

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left - M.left;
    setActive(n > 1 ? Math.round(Math.min(1, Math.max(0, px / plotW)) * (n - 1)) : 0);
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const from = active ?? n - 1;
    setActive(Math.min(n - 1, Math.max(0, from + (e.key === "ArrowRight" ? 1 : -1))));
  };

  const ends = series.map((s) => ({ s, v: s.values[n - 1] ?? 0 }));
  const sortedEnds = ends.map((e) => y(e.v)).sort((a, b) => a - b);
  const labelsFit = sortedEnds.every((v, i) => i === 0 || v - sortedEnds[i - 1] >= LABEL_GAP);
  const tip = active !== null ? series.map((s) => ({ s, v: s.values[active] ?? 0 })).sort((a, b) => b.v - a.v) : [];

  return (
    <div ref={ref} className="relative">
      {width > 0 && n > 0 && (
        <svg width={width} height={H} role="img" tabIndex={0} aria-label={label}
          onPointerMove={onMove} onPointerLeave={() => setActive(null)} onKeyDown={onKey}
          onFocus={() => setActive(n - 1)} onBlur={() => setActive(null)}
          className="block touch-pan-y focus-visible:outline-offset-4">
          {TICKS.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={M.left + plotW} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={1} opacity={t === 0 ? 1 : 0.7} />
              <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="tnum fill-faint text-[10.5px]">{pct(t)}</text>
            </g>
          ))}
          {months.map((m, i) => (
            <text key={m} x={x(i)} y={H - 6} textAnchor="middle" className="fill-faint text-[10.5px]">{monthShort(m)}</text>
          ))}

          {active !== null && <line x1={x(active)} x2={x(active)} y1={M.top} y2={M.top + plotH} stroke="var(--color-line-strong)" strokeWidth={1} />}

          {series.map((s) => (
            <path key={s.id} d={s.values.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("")}
              fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ))}

          {/* end markers (or hovered markers), each with a 2px surface ring */}
          {series.map((s) => {
            const i = active ?? n - 1;
            return <circle key={s.id} cx={x(i)} cy={y(s.values[i] ?? 0)} r={4} fill={s.color} stroke="var(--color-surface)" strokeWidth={2} />;
          })}

          {labelsFit && ends.map(({ s, v }) => (
            <text key={s.id} x={x(n - 1) + 10} y={y(v)} dy="0.32em" className="tnum fill-ink-2 text-[11.5px] font-semibold">{pct(v)}</text>
          ))}
        </svg>
      )}
      {width === 0 && <div style={{ height: H }} />}

      {active !== null && (
        <div className="pointer-events-none absolute top-0 z-10 rounded-sm bg-ink px-3 py-2 text-xs whitespace-nowrap text-paper shadow-float"
          style={{ left: Math.min(Math.max(x(active) + 12, 0), width - 170) }}>
          <div className="mb-1 text-paper/60">{monthLong(months[active])}</div>
          {tip.map(({ s, v }) => (
            <div key={s.id} className="flex items-center gap-2">
              <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: s.color }} />
              <b className="tnum">{pct(v)}</b>
              <span className="text-paper/70">{s.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
