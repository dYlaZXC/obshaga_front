"use client";

import { cn } from "@/lib/cn";
import { Wrench } from "lucide-react";
import { Fragment, type CSSProperties } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { BedPip } from "@/components/ui/BedPip";
import { can } from "@/lib/permissions";
import { useDorm } from "@/lib/store/dorm-store";
import { ApartmentHovercard, useHovercard } from "./ApartmentHovercard";
import type { BedView } from "@/lib/domain/selectors";
import { STATUS } from "@/lib/status";
import { useUi } from "@/lib/store/ui-store";
import type { BedStatus } from "@/lib/types";

export interface Floor {
  floor: number;
  entrances: { entrance: number; apartments: BedView[][] }[];
}

type Props = { floors: Floor[]; entrances: number; isMatch: (b: BedView) => boolean; isFiltered: boolean };

/** Shortest a floor may get: keeps bed pips at least ~10px tall. */
const MIN_FLOOR = 72;

export function FloorGrid({ floors, entrances, isMatch, isFiltered }: Props) {
  // One grid for header + all floors, so entrance columns line up exactly.
  // Entrances share the width equally; below their minimum the card scrolls sideways.
  const cols = `40px repeat(${entrances}, minmax(max-content, 1fr))`;
  // Floors share the height on lg+ (the card has a definite height there); a floor
  // never gets shorter than MIN_FLOOR — below that the card scrolls instead.
  const rows = `auto repeat(${floors.length}, minmax(${MIN_FLOOR}px, 1fr))`;
  return (
    // lg+: the card is a flex-1 one-cell grid, so the inner grid stretches to the
    // card's height and its 1fr floors share it; the card's min-content (floors ×
    // MIN_FLOOR) still wins when the window is too short. Below lg it scrolls sideways.
    <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-surface shadow-card lg:grid lg:flex-1 lg:overflow-visible">
      <div className="grid min-w-max gap-x-4 gap-y-1.5 p-3 md:p-4 xl:gap-x-6" style={{ gridTemplateColumns: cols, gridTemplateRows: rows }}>
        <span />
        {Array.from({ length: entrances }, (_, i) => (
          <span key={i} className="eyebrow pb-1">Подъезд {i + 1}</span>
        ))}
        {floors.map((f) => (
          <Fragment key={f.floor}>
            <span className="tnum sticky left-0 z-[1] grid place-items-center rounded-sm bg-paper/80 text-xs font-semibold text-muted backdrop-blur">{f.floor}</span>
            {f.entrances.map((e) => (
              <div key={e.entrance} className="flex gap-1.5 xl:gap-2">
                {e.apartments.map((apt) => (
                  <ApartmentTile key={apt[0].apartment.id} beds={apt} matches={apt.map(isMatch)} isFiltered={isFiltered} />
                ))}
              </div>
            ))}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/** Text version of an apartment for screen readers (WCAG 1.1.1). */
export function describeApartment(beds: BedView[]): string {
  const apt = beds[0].apartment;
  const count = (s: BedStatus) => beds.filter((b) => b.status === s).length;
  const parts = [`свободно ${count("free")} из ${beds.length}`];
  for (const s of ["booked", "leaving", "blocked"] as const) if (count(s)) parts.push(`${STATUS[s].label.toLowerCase()} ${count(s)}`);
  const debt = beds.filter((b) => b.hasDebt).length;
  const dirty = beds.filter((b) => b.isDirty).length;
  if (debt) parts.push(`долг ${debt}`);
  if (dirty) parts.push(`нужна уборка ${dirty}`);
  if (beds.some((b) => b.needsRepair)) parts.push("нужен ремонт");
  return `Квартира ${apt.number}, ${apt.gender === "f" ? "женская" : "мужская"}: ${parts.join(", ")}`;
}

function ApartmentTile({ beds, matches, isFiltered }: { beds: BedView[]; matches: boolean[]; isFiltered: boolean }) {
  const open = useUi((s) => s.open);
  const { today } = useDormData();
  const role = useDorm((s) => s.role);
  const card = useHovercard();
  const apt = beds[0].apartment;
  const rooms = [...new Map(beds.map((b) => [b.room.id, beds.filter((x) => x.room.id === b.room.id)])).values()];
  const hasMatch = matches.some(Boolean);
  const summary = describeApartment(beds);
  const cardId = `hovercard-${apt.id}`;
  const { onClick: closeCard, ...hoverProps } = card.tileProps;

  return (
    <>
    <button type="button" {...hoverProps}
      onClick={() => { closeCard(); open({ kind: "apartment", apartmentId: apt.id }); }}
      onPointerMove={(e) => card.setHotBedId((e.target as HTMLElement).closest<HTMLElement>("[data-bed]")?.dataset.bed ?? null)}
      aria-label={summary} aria-describedby={card.anchor ? cardId : undefined}
      style={{ "--rooms": rooms.length } as CSSProperties}
      className={cn(
        // Container for the bed pips (see BedPip "fluid"): width-only below lg,
        // width + height on lg+ where the grid gives the tile a definite height.
        "@container group relative flex min-w-[66px] flex-1 flex-col gap-1 rounded-md border px-2 pt-1 pb-2 text-left transition-all duration-(--duration-fast) lg:[container-type:size]",
        "hover:-translate-y-px hover:border-ink hover:shadow-float focus-visible:border-ink",
        isFiltered && !hasMatch ? "border-transparent bg-paper/40" : "border-line bg-white",
      )}>
      <span className="flex items-center justify-between gap-2">
        <span className={cn("tnum text-[11px] font-semibold @[120px]:text-xs", isFiltered && !hasMatch ? "text-faint" : "text-ink-2")}>{apt.number}</span>
        <span aria-hidden className="flex items-center gap-1">
          {beds.some((b) => b.needsRepair) && <Wrench size={10} className="text-repair" />}
          <span className={cn("text-[9.5px] font-semibold", apt.gender === "f" ? "text-[#b0527a]" : "text-booked/70")}>{apt.gender === "f" ? "Ж" : "М"}</span>
        </span>
      </span>
      <span className="grid gap-[3px]">
        {rooms.map((room) => (
          <span key={room[0].room.id} className="flex gap-[2px]">
            {room.map((b) => (
              <BedPip key={b.bed.id} bedId={b.bed.id} status={b.status} hasDebt={b.hasDebt} isDirty={b.isDirty} isFluid isDim={isFiltered && !matches[beds.indexOf(b)]} />
            ))}
          </span>
        ))}
      </span>
    </button>
    {card.anchor && (
      <ApartmentHovercard id={cardId} beds={beds} today={today} anchor={card.anchor} hotBedId={card.hotBedId}
        canSeeDebt={can.seeDebt(role)} handlers={card.cardProps} />
    )}
    </>
  );
}
