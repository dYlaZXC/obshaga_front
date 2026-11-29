import { cn } from "@/lib/cn";

/** Wordmark: four bed pips in a 2×2 grid, one of them "free". */
export function Logo({ tone = "dark", isCompact = false }: { tone?: "dark" | "light"; isCompact?: boolean }) {
  const pip = tone === "dark" ? "bg-ink" : "bg-paper";
  return (
    <span className="inline-flex items-center gap-2.5">
      <span aria-hidden className="grid grid-cols-2 gap-[3px]">
        <span className={cn("h-[11px] w-2 rounded-[2px]", pip)} />
        <span className={cn("h-[11px] w-2 rounded-[2px]", pip)} />
        <span className="h-[11px] w-2 rounded-[2px] bg-free" />
        <span className={cn("h-[11px] w-2 rounded-[2px]", pip)} />
      </span>
      {!isCompact && (
        <span className={cn("display text-[17px] font-semibold tracking-tight", tone === "dark" ? "text-ink" : "text-paper")}>Общага</span>
      )}
    </span>
  );
}
