"use client";

import { useEffect, useRef, useState } from "react";
import type { Month } from "@/lib/domain/analytics";

/**
 * Categorical slots for properties, validated against --color-surface
 * (#fffdf8) with the dataviz validator, all pairs: CVD ΔE ≥ 13.8, normal ≥ 22,
 * contrast ≥ 3:1. Deliberately not the status hues (free/booked/leaving/debt).
 * Past three properties, the rest fold into "Остальные" (OTHER).
 */
export const SERIES_COLORS = ["#009a92", "#6f4fd6", "#c97a1a"] as const;
export const OTHER_COLOR = "#a49d90";
export const MAX_SERIES = SERIES_COLORS.length;

export interface Series {
  id: string;
  name: string;
  color: string;
  values: number[];
}

const SHORT = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const LONG = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];

export const monthShort = (m: Month): string => SHORT[Number(m.slice(5, 7)) - 1] ?? m;
export const monthLong = (m: Month): string => `${LONG[Number(m.slice(5, 7)) - 1] ?? m} ${m.slice(0, 4)}`;

export const pct = (rate: number): string => `${Math.round(rate * 100)}%`;

/** Clean axis ticks from 0: steps of 1/2/5 × 10^n, about `count` of them. */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0];
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((v) => v >= raw) ?? pow * 10;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}

/** Rendered width of an element, so charts draw at real pixels (text never scales). */
export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}
