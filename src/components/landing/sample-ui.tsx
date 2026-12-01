import { Banknote, CalendarCheck, DoorOpen, KeyRound, LogOut, Sparkles, TriangleAlert, Wrench } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { BedPip } from "@/components/ui/BedPip";
import { cn } from "@/lib/cn";
import type { DayEvent, EventKind, EventTone, SampleApartment, SampleBed } from "@/lib/landing/sample";

/** The landing's copies of app pieces (a flat tile, an event card), drawn from sample data. */

const ICON: Record<EventKind, ReactNode> = {
  payment: <Banknote size={15} />,
  booking: <CalendarCheck size={15} />,
  checkin: <KeyRound size={15} />,
  leaving: <DoorOpen size={15} />,
  overdue: <TriangleAlert size={15} />,
  vacated: <LogOut size={15} />,
  cleaned: <Sparkles size={15} />,
};

export const TONE: Record<EventTone, string> = {
  free: "bg-free-tint text-free",
  booked: "bg-booked-tint text-booked",
  leaving: "bg-leaving-tint text-leaving-ink",
  debt: "bg-debt-tint text-debt",
  ink: "bg-paper-2 text-ink",
};

export function EventCard({ event, className, style }: { event: DayEvent; className?: string; style?: CSSProperties }) {
  return (
    <div style={style} className={cn("flex items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2", className)}>
      <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", TONE[event.tone])} aria-hidden>{ICON[event.kind]}</span>
      <span className="min-w-0">
        <span className="block truncate text-[12.5px] font-semibold">{event.title}</span>
        <span className="block truncate text-[11.5px] text-muted">{event.detail}</span>
      </span>
    </div>
  );
}

export function GenderMark({ gender }: { gender: SampleApartment["gender"] }) {
  return <span className={gender === "Ж" ? "text-[#b4457a]" : "text-booked"}>{gender}</span>;
}

/** A flat on the board: number, gender, a wrench when something is broken, a row of pips per room. */
export function SampleTile({ apt, dim, pipClass, className }: {
  apt: SampleApartment;
  /** Beds to fade out (a board filter). */
  dim?: (bed: SampleBed) => boolean;
  pipClass?: string;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 rounded-md border bg-surface px-2 py-1.5", apt.needsRepair ? "border-repair/50" : "border-line", className)}>
      <div className="mb-1 flex items-center justify-between gap-1 text-[10.5px] font-semibold">
        <span className="tnum">{apt.number}</span>
        <span className="flex items-center gap-1">
          {apt.needsRepair && <Wrench size={10} className="text-repair" aria-hidden />}
          <GenderMark gender={apt.gender} />
        </span>
      </div>
      <div className="grid gap-[3px]">
        {apt.rooms.map((room, r) => (
          <div key={r} className="flex gap-[3px]">
            {room.map((bed, b) => (
              <BedPip key={b} status={bed.status} hasDebt={bed.hasDebt} isDirty={bed.isDirty} isDim={dim?.(bed)}
                className={cn("h-2.5 w-[clamp(7px,1.1vw,12px)] transition-[background-color,opacity] duration-500", pipClass)} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
