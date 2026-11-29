import { cn } from "@/lib/cn";
import type { BedStatus } from "@/lib/types";

/**
 * One bed = one pip. The fill is the occupancy layer only; debt and cleaning
 * are markers on top. Every state also differs by shape, not just colour
 * (WCAG 1.4.1): free = outline, leaving = half-filled, blocked = hatched,
 * debt = bar along the bottom, needs cleaning = corner notch.
 */
const PIP: Record<BedStatus, string> = {
  free: "border-[1.5px] border-free bg-free-tint",
  booked: "bg-booked",
  busy: "bg-busy",
  leaving: "bg-[linear-gradient(to_top,var(--color-leaving)_55%,var(--color-leaving-tint)_55%)] ring-1 ring-inset ring-leaving",
  blocked:
    "border border-blocked bg-[repeating-linear-gradient(135deg,var(--color-blocked)_0_1.5px,var(--color-paper-2)_1.5px_4px)]",
};

/**
 * `isFluid` (board only): sized from the enclosing @container (the apartment tile).
 * - width: the largest room (5 beds + 4 gaps of 2px) spans the tile;
 * - height below lg: grows slowly with width;
 * - height on lg+: the tile's content height (cqh excludes its padding) minus the
 *   label row and its gap (~18px), split between its rooms (`--rooms`, set on the
 *   tile), minus the 3px gap between room rows.
 */
const FLUID =
  "w-[clamp(8px,calc((100cqw-8px)/5),96px)] h-[clamp(12px,calc(100cqw/14),20px)] " +
  "lg:h-[clamp(8px,calc((100cqh-18px)/var(--rooms,3)-3px),30px)]";

type Props = {
  status: BedStatus;
  hasDebt?: boolean;
  isDirty?: boolean;
  isDim?: boolean;
  isFluid?: boolean;
  /** Lets a parent tell which pip the pointer is on (event delegation). */
  bedId?: string;
  className?: string;
};

export function BedPip({ status, hasDebt, isDirty, isDim, isFluid, bedId, className }: Props) {
  return (
    <span
      aria-hidden
      data-bed={bedId}
      className={cn(
        "relative block h-3 w-2 overflow-hidden rounded-[2.5px] transition-opacity duration-(--duration-fast)",
        isFluid && FLUID,
        PIP[status],
        isDim && "opacity-15",
        className,
      )}
    >
      {hasDebt && <span className="absolute inset-x-0 bottom-0 h-[max(3px,22%)] bg-debt" />}
      {isDirty && (
        <span className="absolute top-0 right-0 size-[max(5px,40%)] max-h-[9px] max-w-[9px] bg-dirty [clip-path:polygon(0_0,100%_0,100%_100%)]" />
      )}
    </span>
  );
}
