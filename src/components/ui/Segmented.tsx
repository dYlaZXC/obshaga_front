"use client";

import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

export type SegmentOption<T extends string> = { value: T; label: ReactNode; count?: number; dot?: string };

type Props<T extends string> = {
  value: T;
  onChange: (v: T) => void;
  options: readonly SegmentOption<T>[];
  label: string;
  /** `pills` scrolls horizontally — for filters. `track` fills the width — for small choices in forms. */
  look?: "pills" | "track";
  className?: string;
};

export function Segmented<T extends string>({ value, onChange, options, label, look = "pills", className }: Props<T>) {
  const isTrack = look === "track";
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        isTrack ? "grid auto-cols-fr grid-flow-col gap-1 rounded-[12px] bg-paper-2/80 p-1" : "scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1",
        className,
      )}
    >
      {options.map((o) => {
        const isActive = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex shrink-0 items-center justify-center gap-1.5 text-[13px] font-medium whitespace-nowrap transition-all duration-(--duration-fast)",
              isTrack ? "h-9 rounded-[9px] px-3" : "h-8 rounded-full border px-3",
              isTrack && (isActive ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink"),
              !isTrack && (isActive ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink-2 hover:border-line-strong"),
            )}
          >
            {o.dot ? <span aria-hidden className={cn("size-2 rounded-full", o.dot)} /> : null}
            {o.label}
            {o.count !== undefined ? (
              <span className={cn("tnum text-xs", isActive ? "opacity-70" : "text-faint")}>{o.count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
