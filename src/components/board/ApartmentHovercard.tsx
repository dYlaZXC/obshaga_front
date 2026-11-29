"use client";

import { useCallback, useEffect, useRef, useState, type FocusEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { BedPip } from "@/components/ui/BedPip";
import { Kbd } from "@/components/ui/Bits";
import { LogIn, LogOut, Wallet } from "lucide-react";
import { apartmentStats, shortName } from "@/lib/apartment-stats";
import { cn } from "@/lib/cn";
import { bedSummary } from "@/lib/bed-summary";
import type { BedView } from "@/lib/domain/selectors";
import { dateShort, money, relativeDay } from "@/lib/format";
import type { ISODate } from "@/lib/types";

const OPEN_DELAY = 220;
/** Time to move the pointer from the tile onto the card (WCAG 1.4.13 "hoverable"). */
const CLOSE_DELAY = 140;
const CARD_W = 288;
const GAP = 8;

type Anchor = { rect: DOMRect };

/**
 * Hover/focus card for an apartment tile. Opens after a short delay on mouse
 * hover or keyboard focus (never on touch — a tap opens the apartment sheet),
 * stays open while the pointer is over the card, closes on Esc or scroll.
 */
export function useHovercard() {
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [hotBedId, setHotBedId] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  const clear = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  const close = useCallback(() => {
    clear();
    setAnchor(null);
    setHotBedId(null);
  }, []);

  useEffect(() => {
    if (!anchor) return;
    // Esc dismisses it wherever focus and pointer are (WCAG 1.4.13 "dismissible").
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [anchor, close]);
  useEffect(() => clear, []);

  const show = (el: Element, delay: number) => {
    clear();
    timer.current = window.setTimeout(() => setAnchor({ rect: el.getBoundingClientRect() }), delay);
  };
  const hideSoon = () => {
    clear();
    timer.current = window.setTimeout(close, CLOSE_DELAY);
  };

  return {
    anchor,
    hotBedId,
    setHotBedId,
    close,
    tileProps: {
      // Already showing (moving between windows of one facade): follow at once.
      onPointerEnter: (e: PointerEvent<Element>) => e.pointerType !== "touch" && show(e.currentTarget, anchor ? 0 : OPEN_DELAY),
      onPointerLeave: hideSoon,
      onFocus: (e: FocusEvent<Element>) => e.currentTarget.matches(":focus-visible") && show(e.currentTarget, 0),
      onBlur: close,
      onClick: close,
    },
    cardProps: { onPointerEnter: clear, onPointerLeave: hideSoon },
  };
}

/** Right of the tile if it fits, else left; vertically clamped to the viewport. */
function place(rect: DOMRect, height: number): { left: number; top: number; side: "left" | "right" } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const fitsRight = rect.right + GAP + CARD_W <= vw - GAP;
  const left = fitsRight ? rect.right + GAP : Math.max(GAP, rect.left - GAP - CARD_W);
  const top = Math.min(Math.max(GAP, rect.top - 6), Math.max(GAP, vh - height - GAP));
  return { left, top, side: fitsRight ? "right" : "left" };
}

type CardProps = {
  id: string;
  beds: BedView[];
  today: ISODate;
  anchor: Anchor;
  hotBedId: string | null;
  canSeeDebt: boolean;
  handlers: { onPointerEnter: () => void; onPointerLeave: () => void };
};

/**
 * The apartment at a glance: a strip of its beds, who lives / is free /
 * is booked, how they pay, what changes next. Names of every resident are
 * one click away in the apartment sheet, so the card stays small.
 */
export function ApartmentHovercard({ id, beds, today, anchor, hotBedId, canSeeDebt, handlers }: CardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => setHeight(ref.current?.offsetHeight ?? 0), [beds, hotBedId]);

  const apt = beds[0].apartment;
  const s = apartmentStats(beds, today);
  const hot = hotBedId ? beds.find((b) => b.bed.id === hotBedId) : undefined;
  const pos = place(anchor.rect, height);

  return createPortal(
    <div ref={ref} id={id} role="tooltip" {...handlers}
      style={{ left: pos.left, top: pos.top, width: CARD_W, visibility: height ? "visible" : "hidden" }}
      className={cn(
        "fixed z-50 overflow-hidden rounded-lg border border-line bg-surface text-left text-[12px] shadow-float",
        "motion-safe:animate-pop",
        pos.side === "right" ? "origin-left" : "origin-right",
      )}>
      <header className="px-3.5 pt-3 pb-2.5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[15px] font-semibold">Квартира {apt.number}</span>
          <span className="text-muted"><b className="tnum text-ink">{s.free}</b> своб. из {s.total}</span>
        </div>
        <div className="text-[11.5px] text-muted">
          {apt.floor} этаж · подъезд {apt.entrance} · {apt.gender === "f" ? "женская" : "мужская"}
        </div>
        {/* every bed, grouped by room */}
        <div className="mt-2.5 flex flex-wrap gap-x-2.5 gap-y-1" aria-hidden>
          {s.rooms.map((r) => (
            <span key={r.id} className="flex gap-[3px]">
              {r.beds.map((b) => (
                <BedPip key={b.bed.id} status={b.status} hasDebt={canSeeDebt && b.hasDebt} isDirty={b.isDirty}
                  className={cn("h-4 w-2.5", hot?.bed.id === b.bed.id && "outline-2 outline-offset-1 outline-ink")} />
              ))}
            </span>
          ))}
        </div>
      </header>

      {hot && <HotBed b={hot} today={today} canSeeDebt={canSeeDebt} />}

      <dl className="grid grid-cols-3 border-y border-line">
        <Stat label="Живут" value={s.living} />
        <Stat label="Свободно" value={s.free} />
        <Stat label={s.blocked ? "Бронь / рем." : "Бронь"} value={s.blocked ? `${s.booked} · ${s.blocked}` : s.booked} />
      </dl>

      <div className="grid gap-2 px-3.5 py-2.5">
        {canSeeDebt && s.living > 0 && <Payments paid={s.paid} debtors={s.debtors} debt={s.debt} />}
        {(s.nextOut || s.nextIn) && (
          <ul className="grid gap-0.5">
            {s.nextOut && <Event icon={LogOut} label="Выезд" name={s.nextOut.name} when={relativeDay(s.nextOut.date, today)} />}
            {s.nextIn && <Event icon={LogIn} label="Заезд" name={s.nextIn.name} when={s.nextIn.date <= today ? "сегодня" : `с ${dateShort(s.nextIn.date)}`} />}
          </ul>
        )}
        <ul className="grid gap-0.5 text-[11.5px] text-muted">
          {s.rooms.map((r) => (
            <li key={r.id} className="flex justify-between gap-2">
              <span>Комната {r.index} · {CAPACITY_SHORT(r.capacity)}</span>
              <span className="tnum">{money(r.price)}{r.free > 0 && <b className="ml-2 font-medium text-ink">{r.free} своб.</b>}</span>
            </li>
          ))}
        </ul>
      </div>

      <footer className="flex items-center justify-between border-t border-line bg-paper/50 px-3.5 py-1.5 text-[11px] text-muted">
        <span>Клик — все жильцы и действия</span>
        <Kbd>Enter</Kbd>
      </footer>
    </div>,
    document.body,
  );
}

const CAPACITY_SHORT = (n: number) => `${n}-мест.`;

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="border-line px-3.5 py-2 not-first:border-l">
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd className="tnum text-[16px] leading-tight font-semibold">{value}</dd>
    </div>
  );
}

/** Paid vs owing among those living here: a two-part bar and the sum owed. */
function Payments({ paid, debtors, debt }: { paid: number; debtors: number; debt: number }) {
  const total = paid + debtors;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="flex items-center gap-1.5">
          <Wallet className="size-3.5 text-muted" aria-hidden />
          {debtors === 0 ? <span>Все {total} оплатили</span> : <span>Оплатили <b className="tnum">{paid}</b> из {total}</span>}
        </span>
        {debtors > 0 && <span className="tnum font-medium text-debt">долг {money(debt)}</span>}
      </div>
      <div className="mt-1.5 flex h-1.5 gap-[2px] overflow-hidden rounded-full" aria-hidden>
        {paid > 0 && <span className="rounded-full bg-ink-2/55" style={{ flex: paid }} />}
        {debtors > 0 && <span className="rounded-full bg-debt" style={{ flex: debtors }} />}
      </div>
    </div>
  );
}

function Event({ icon: Icon, label, name, when }: { icon: typeof LogIn; label: string; name: string; when: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <Icon className="size-3.5 shrink-0 text-muted" aria-hidden />
      <span className="w-12 shrink-0 text-muted">{label}</span>
      <span className="min-w-0 flex-1 truncate">{shortName(name)}</span>
      <span className="shrink-0 text-muted">{when}</span>
    </li>
  );
}

/** The bed under the pointer (plan view): one line about it. */
function HotBed({ b, today, canSeeDebt }: { b: BedView; today: ISODate; canSeeDebt: boolean }) {
  const s = bedSummary(b, today);
  const flags = s.flags.filter((f) => f.kind !== "debt" || canSeeDebt);
  return (
    <div className="border-t border-line bg-paper-2/60 px-3.5 py-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate font-medium">{s.title}</span>
        <span className={cn("shrink-0 text-[11.5px]", b.status === "leaving" || s.detail === "выезд просрочен" ? "text-leaving-ink" : "text-muted")}>{s.detail}</span>
      </div>
      {flags.length > 0 && (
        <div className="flex flex-wrap gap-x-2 text-[11.5px]">
          {flags.map((f) => (
            <span key={f.kind} className={f.kind === "debt" ? "text-debt" : f.kind === "dirty" ? "text-dirty" : "text-booked"}>{f.text}</span>
          ))}
        </div>
      )}
    </div>
  );
}
