"use client";

import { Banknote, CalendarCheck, DoorOpen, KeyRound, LogOut, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BedPip } from "@/components/ui/BedPip";
import { cn } from "@/lib/cn";
import type { BedStatus } from "@/lib/types";

/**
 * Hero illustration: one entrance of a dorm, living a day on fast-forward —
 * bookings, check-ins, Kaspi payments, departures. Fictional data, decorative
 * (the section around it says the same in words).
 */

type Bed = { status: BedStatus; hasDebt: boolean };
type Apartment = { number: number; gender: "М" | "Ж"; rooms: Bed[][] };
type Event = { id: number; icon: ReactNode; title: string; detail: string; tone: "free" | "booked" | "leaving" | "debt" | "ink" };

const FLOORS = 4;
const PER_FLOOR = 3;
const TICK_MS = 1700;
const SHOWN_EVENTS = 3;
const ROOM_SHAPES = [[3, 3, 2], [2, 2], [4, 3], [3, 2, 2], [2, 3], [4, 4]];
const NAMES = ["Смагулова К.", "Ахметов М.", "Ермеков Д.", "Сапарова А.", "Касымов Р.", "Нурланова Ж.", "Бекова Д.", "Жумабаев А."];
const PRICE = "90 000 ₸";

/** Small seeded PRNG: the first frame is the same on the server and in the browser. */
function prng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function initialBoard(): Apartment[][] {
  const rnd = prng(11);
  const pick = (): Bed => {
    const r = rnd();
    const status: BedStatus = r < 0.16 ? "free" : r < 0.22 ? "booked" : r < 0.3 ? "leaving" : r < 0.33 ? "blocked" : "busy";
    return { status, hasDebt: status === "busy" && rnd() < 0.12 };
  };
  return Array.from({ length: FLOORS }, (_, f) =>
    Array.from({ length: PER_FLOOR }, (_, i) => {
      const floor = FLOORS - f + 1;
      const shape = ROOM_SHAPES[(f * PER_FLOOR + i) % ROOM_SHAPES.length];
      return {
        number: (floor - 1) * PER_FLOOR + i + 1,
        gender: (f + i) % 2 ? "Ж" : "М",
        rooms: shape.map((n) => Array.from({ length: n }, pick)),
      };
    }),
  );
}

/** One step of the day: the bed's next state and what happened, in words. */
function advance(bed: Bed, apt: number, name: string): { bed: Bed; event: Omit<Event, "id"> } | null {
  const where = `кв. ${apt}`;
  if (bed.hasDebt) return { bed: { ...bed, hasDebt: false }, event: { icon: <Banknote size={15} />, title: `Kaspi · +${PRICE}`, detail: `${name} · ${where}`, tone: "free" } };
  switch (bed.status) {
    case "free":
      return { bed: { ...bed, status: "booked" }, event: { icon: <CalendarCheck size={15} />, title: "Новая бронь", detail: `${name} · ${where} · с 1-го`, tone: "booked" } };
    case "booked":
      return { bed: { ...bed, status: "busy" }, event: { icon: <KeyRound size={15} />, title: "Заселение", detail: `${name} · ${where}`, tone: "ink" } };
    case "busy":
      return Math.random() < 0.5
        ? { bed: { ...bed, status: "leaving" }, event: { icon: <DoorOpen size={15} />, title: "Выезд через 3 дня", detail: `${name} · ${where}`, tone: "leaving" } }
        : { bed: { ...bed, hasDebt: true }, event: { icon: <TriangleAlert size={15} />, title: "Срок оплаты прошёл", detail: `${name} · ${where} · ${PRICE}`, tone: "debt" } };
    case "leaving":
      return { bed: { ...bed, status: "free" }, event: { icon: <LogOut size={15} />, title: "Место освободилось", detail: `${where} · можно заселять`, tone: "free" } };
    default:
      return null;
  }
}

function useDayOnFastForward() {
  const [board, setBoard] = useState(initialBoard);
  const [events, setEvents] = useState<Event[]>([]);
  const boardRef = useRef(board);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let seq = 0;
    const pick = (n: number) => Math.floor(Math.random() * n);
    const id = window.setInterval(() => {
      const prev = boardRef.current;
      const f = pick(FLOORS);
      const a = pick(PER_FLOOR);
      const apt = prev[f][a];
      const r = pick(apt.rooms.length);
      const b = pick(apt.rooms[r].length);
      const step = advance(apt.rooms[r][b], apt.number, NAMES[pick(NAMES.length)]);
      if (!step) return;
      const next = prev.map((row, fi) =>
        fi !== f ? row : row.map((ap, ai) =>
          ai !== a ? ap : { ...ap, rooms: ap.rooms.map((room, ri) => (ri !== r ? room : room.map((bed, bi) => (bi === b ? step.bed : bed)))) }),
      );
      boardRef.current = next;
      seq += 1;
      setBoard(next);
      setEvents((list) => [{ ...step.event, id: seq }, ...list].slice(0, SHOWN_EVENTS));
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  return { board, events };
}

const TONE: Record<Event["tone"], string> = {
  free: "bg-free-tint text-free",
  booked: "bg-booked-tint text-booked",
  leaving: "bg-leaving-tint text-leaving-ink",
  debt: "bg-debt-tint text-debt",
  ink: "bg-paper-2 text-ink",
};

export function LiveBoard() {
  const { board, events } = useDayOnFastForward();
  const beds = board.flat().flatMap((a) => a.rooms.flat());
  const free = beds.filter((b) => b.status === "free").length;
  const debt = beds.filter((b) => b.hasDebt).length;

  return (
    <div className="relative pb-32" aria-hidden>
      <div className="relative rotate-[-1.2deg] rounded-xl border border-line bg-surface p-4 shadow-float sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <div className="eyebrow">Корпус 1 · Подъезд 2</div>
            <div className="mt-1 text-[15px] font-semibold">Шахматка</div>
          </div>
          <span className="flex items-center gap-1.5 rounded-full bg-paper-2 px-2.5 py-1 text-[11.5px] font-medium text-ink-2">
            <span className="relative flex size-2">
              <span className="absolute inset-0 rounded-full bg-free opacity-60 motion-safe:animate-ping" />
              <span className="relative size-2 rounded-full bg-free" />
            </span>
            сейчас
          </span>
        </div>

        <div className="grid gap-2">
          {board.map((row, f) => (
            <div key={f} className="flex gap-2">
              <div className="grid w-6 shrink-0 place-items-center rounded-md bg-paper-2/70 text-[11px] font-semibold text-muted">{FLOORS - f + 1}</div>
              {row.map((apt) => (
                <div key={apt.number} className="min-w-0 flex-1 rounded-md border border-line bg-surface px-2 py-1.5">
                  <div className="mb-1 flex justify-between text-[10px] font-semibold">
                    <span>{apt.number}</span>
                    <span className={apt.gender === "Ж" ? "text-[#b4457a]" : "text-booked"}>{apt.gender}</span>
                  </div>
                  <div className="grid gap-[3px]">
                    {apt.rooms.map((room, r) => (
                      <div key={r} className="flex gap-[3px]">
                        {room.map((bed, b) => (
                          <BedPip key={b} status={bed.status} hasDebt={bed.hasDebt} className="h-2.5 w-[clamp(7px,1.3vw,13px)] transition-colors duration-500" />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap justify-end gap-x-4 gap-y-1 border-t border-line pt-3 text-[12px] text-muted">
          <span>Свободно <b className="tnum text-free">{free}</b></span>
          <span>Долг <b className="tnum text-debt">{debt}</b></span>
          <span>Всего мест <b className="tnum text-ink">{beds.length}</b></span>
        </div>
      </div>

      <ol className="pointer-events-none absolute bottom-3 -left-2 grid w-[min(270px,78%)] gap-2 sm:-left-10">
        {events.map((e, i) => (
          <li key={e.id} style={{ opacity: 1 - i * 0.28 }}
            className="flex animate-rise items-center gap-2.5 rounded-lg border border-line bg-surface/95 px-3 py-2 shadow-float backdrop-blur">
            <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", TONE[e.tone])}>{e.icon}</span>
            <span className="min-w-0">
              <span className="block truncate text-[12.5px] font-semibold">{e.title}</span>
              <span className="block truncate text-[11.5px] text-muted">{e.detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
