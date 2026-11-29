import { cn } from "@/lib/cn";
import type { ReactNode } from "react";
import { initials } from "@/lib/format";
import { STATUS } from "@/lib/status";
import type { BedStatus } from "@/lib/types";

export function StatusBadge({ status, children, className }: { status: BedStatus; children?: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap", STATUS[status].badge, className)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", STATUS[status].fill)} />
      {children ?? STATUS[status].label}
    </span>
  );
}

const AVATAR_TONES = ["bg-[#e8dccb]", "bg-[#d9e3d4]", "bg-[#dcdcec]", "bg-[#efd9cf]", "bg-[#e4e0c8]", "bg-[#d4e1e3]"];

export function Avatar({ name, size = 40, className }: { name: string; size?: number; className?: string }) {
  const tone = AVATAR_TONES[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_TONES.length];
  return (
    <span
      aria-hidden
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-semibold text-ink-2", tone, className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {initials(name)}
    </span>
  );
}

export function Card({ children, className, as: Tag = "section" }: { children: ReactNode; className?: string; as?: "section" | "div" | "article" }) {
  return <Tag className={cn("rounded-lg border border-line bg-surface shadow-card", className)}>{children}</Tag>;
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="grid place-items-center gap-2 px-6 py-14 text-center">
      {icon ? <div className="grid size-12 place-items-center rounded-full bg-paper-2 text-muted">{icon}</div> : null}
      <p className="font-medium">{title}</p>
      {children ? <div className="max-w-xs text-sm text-muted">{children}</div> : null}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-[5px] border border-line-strong bg-surface px-1.5 font-sans text-[11px] text-muted shadow-[0_1px_0_var(--color-line-strong)]">{children}</kbd>;
}

const TONE_TEXT = { debt: "text-debt", free: "text-free", leaving: "text-leaving-ink" } as const;

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "debt" | "free" | "leaving" }) {
  return (
    <div className="min-w-0">
      <div className="eyebrow">{label}</div>
      <div className={cn("display tnum mt-1.5 text-xl font-medium md:text-[22px]", tone && TONE_TEXT[tone])}>{value}</div>
      {hint ? <div className="mt-0.5 text-xs text-muted">{hint}</div> : null}
    </div>
  );
}
