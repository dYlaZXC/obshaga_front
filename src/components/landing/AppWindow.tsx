"use client";

import { Home, LayoutGrid, MessageCircle, UserCog, Users, Wallet } from "lucide-react";
import { Logo } from "@/components/app/Logo";
import { cn } from "@/lib/cn";
import { countMatching, type DayEvent } from "@/lib/landing/sample";
import { EventCard, SampleTile } from "./sample-ui";
import { useLiveDay } from "./use-live-day";

/**
 * The hero: the app itself — menu, a building on the board and the day's
 * events coming in. Fictional data on fast-forward; decorative (the hero says
 * the same in words for screen readers).
 */

const NAV = [
  { icon: Home, label: "Главная" },
  { icon: LayoutGrid, label: "Шахматка", isActive: true },
  { icon: Users, label: "Жильцы" },
  { icon: Wallet, label: "Деньги" },
  { icon: MessageCircle, label: "Чаты" },
  { icon: UserCog, label: "Сотрудники" },
];

/** What the feed shows before the first tick (and for reduced motion). */
const AT_REST: (DayEvent & { id: number })[] = [
  { id: -1, kind: "payment", title: "Оплата · +45 000 ₸", detail: "Сапарова А. · кв. 12 · Kaspi", tone: "free" },
  { id: -2, kind: "checkin", title: "Заселение", detail: "Ермеков Т. · кв. 7", tone: "ink" },
  { id: -3, kind: "booking", title: "Новая бронь", detail: "Касымова Д. · кв. 15", tone: "booked" },
];

export function AppWindow() {
  const { building, events } = useLiveDay({ floors: 5, perFloor: 4, seed: 11, tickMs: 1600, shown: 4, media: "(max-width: 1023px)" });
  const feed = events.length > 0 ? events : AT_REST;
  const counters = [
    { label: "Свободно", value: countMatching(building, "free"), tone: "text-free" },
    { label: "Бронь", value: countMatching(building, "booked"), tone: "text-booked" },
    { label: "Долг", value: countMatching(building, "debt"), tone: "text-debt" },
    { label: "Уборка", value: countMatching(building, "dirty"), tone: "text-dirty" },
  ];

  return (
    <div aria-hidden className="overflow-hidden rounded-[22px] border border-line-strong/70 bg-surface shadow-float">
      <div className="grid lg:grid-cols-[188px_minmax(0,1fr)_268px]">
        <nav className="hidden border-r border-line bg-paper/50 px-3 py-4 lg:block">
          <div className="px-2 pb-5"><Logo /></div>
          <ul className="grid gap-0.5 text-[13px]">
            {NAV.map(({ icon: Icon, label, isActive }) => (
              <li key={label} className={cn("flex items-center gap-2.5 rounded-md px-2.5 py-2", isActive ? "bg-surface font-semibold text-ink shadow-card" : "text-ink-2")}>
                <Icon size={15} />{label}
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 p-4 sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="eyebrow">Общежитие · Корпус 1</div>
              <div className="mt-1 text-[17px] font-semibold">Шахматка</div>
            </div>
            <div className="flex rounded-md bg-paper-2 p-0.5 text-[12px] font-medium">
              <span className="rounded-[6px] bg-surface px-2.5 py-1 shadow-card">План</span>
              <span className="px-2.5 py-1 text-muted">Календарь</span>
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-4 gap-2">
            {counters.map((c) => (
              <div key={c.label} className="rounded-md bg-paper/70 px-2.5 py-2">
                <dt className="truncate text-[11px] text-muted">{c.label}</dt>
                <dd key={c.value} className={cn("tnum animate-rise text-[20px] leading-tight font-semibold", c.tone)}>{c.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-4 grid gap-1.5">
            {building.map((row) => (
              <div key={row[0].floor} className="flex gap-1.5">
                <div className="grid w-6 shrink-0 place-items-center rounded-md bg-paper-2/70 text-[11px] font-semibold text-muted">{row[0].floor}</div>
                {row.map((apt) => <SampleTile key={apt.number} apt={apt} className="flex-1" />)}
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-line bg-paper/40 p-4 lg:border-t-0 lg:border-l">
          <div className="mb-3 flex items-center justify-between">
            <span className="eyebrow">Сегодня</span>
            <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-2">
              <span className="relative flex size-2">
                <span className="absolute inset-0 rounded-full bg-free opacity-60 motion-safe:animate-ping" />
                <span className="relative size-2 rounded-full bg-free" />
              </span>
              сейчас
            </span>
          </div>
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {feed.map((e, i) => (
              <li key={e.id} className={cn(i > 1 && "hidden lg:block")}>
                <EventCard event={e} className="animate-rise shadow-card" style={{ opacity: 1 - i * 0.18 }} />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
