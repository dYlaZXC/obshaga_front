"use client";

import { useEffect, useRef, useState } from "react";
import { advance, prng, residentName, sampleBuilding, withBed, type DayEvent, type SampleBuilding } from "@/lib/landing/sample";

export type LiveEvent = DayEvent & { id: number };

/**
 * A day on fast-forward: every tick one bed moves on (booked, settled in,
 * paid, leaving, cleaned). Starts from the seeded building, so the first frame
 * matches the server; stays still for people who prefer reduced motion.
 */
export function useLiveDay({ floors, perFloor, seed, tickMs, shown, media }: {
  floors: number; perFloor: number; seed: number; tickMs: number; shown: number;
  /** Runs only where this media query matches (where the window is shown at all). */
  media?: string;
}) {
  const [building, setBuilding] = useState<SampleBuilding>(() => sampleBuilding(floors, perFloor, seed));
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const ref = useRef(building);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (media && !window.matchMedia(media).matches) return;
    const rnd = prng(Date.now() | 0);
    const roll = (n: number) => Math.floor(rnd() * n);
    let seq = 0;
    const id = window.setInterval(() => {
      const prev = ref.current;
      const f = roll(prev.length);
      const a = roll(prev[f].length);
      const apt = prev[f][a];
      const r = roll(apt.rooms.length);
      const b = roll(apt.rooms[r].length);
      const step = advance(apt.rooms[r][b], apt.number, residentName(rnd, apt.gender), rnd());
      if (!step) return;
      const next = withBed(prev, f, a, r, b, step.bed);
      ref.current = next;
      seq += 1;
      setBuilding(next);
      setEvents((list) => [{ ...step.event, id: seq }, ...list].slice(0, shown));
    }, tickMs);
    return () => window.clearInterval(id);
  }, [tickMs, shown, media]);

  return { building, events };
}
