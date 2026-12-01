import { ArrowUp } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/app/Logo";
import { BedPip } from "@/components/ui/BedPip";
import type { BedStatus } from "@/lib/types";

/**
 * The ground under the night facade: where to go next, the board's legend as
 * a cheat sheet, and the name set large like a sign on the building.
 */

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Продукт",
    links: [
      { href: "#board", label: "Шахматка" },
      { href: "#day", label: "Один день" },
      { href: "#money", label: "Деньги" },
      { href: "#features", label: "Возможности" },
    ],
  },
  {
    title: "Начать",
    links: [
      { href: "/demo", label: "Открыть демо" },
      { href: "/signin", label: "Войти" },
      { href: "#start", label: "Как подключиться" },
    ],
  },
];

const LEGEND: { status: BedStatus; label: string; hasDebt?: boolean; isDirty?: boolean }[] = [
  { status: "free", label: "Свободно" },
  { status: "booked", label: "Бронь" },
  { status: "busy", label: "Занято" },
  { status: "leaving", label: "Скоро выезд" },
  { status: "blocked", label: "Не сдаётся" },
  { status: "busy", label: "Долг", hasDebt: true },
  { status: "free", label: "Нужна уборка", isDirty: true },
];

export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-[#1d2433] text-paper/70">
      <div className="mx-auto max-w-[1320px] px-5 pt-14 md:px-8">
        <div className="grid gap-10 border-b border-paper/10 pb-12 grid-cols-2 md:grid-cols-[minmax(0,1.2fr)_repeat(2,minmax(0,0.6fr))_minmax(0,1fr)]">
          <div className="col-span-2 grid content-start gap-4 md:col-span-1">
            <Logo tone="light" />
            <p className="max-w-[26ch] text-[14.5px] leading-relaxed">Система управления общежитиями. Каждое место — на своём месте.</p>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title} className="grid content-start gap-3 text-[14px]">
              <span className="eyebrow text-paper/40">{col.title}</span>
              {col.links.map((l) =>
                l.href.startsWith("#")
                  ? <a key={l.href} href={l.href} className="w-fit rounded-sm transition-colors hover:text-paper">{l.label}</a>
                  : <Link key={l.href} href={l.href} className="w-fit rounded-sm transition-colors hover:text-paper">{l.label}</Link>,
              )}
            </nav>
          ))}

          <div className="col-span-2 grid content-start gap-3 md:col-span-1">
            <span className="eyebrow text-paper/40">Как читать шахматку</span>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px]">
              {LEGEND.map((l) => (
                <li key={l.label} className="flex items-center gap-2">
                  <BedPip status={l.status} hasDebt={l.hasDebt} isDirty={l.isDirty} className="h-4 w-3 shrink-0" />
                  {l.label}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 py-6 text-[13px] text-paper/50">
          <span>© 2026 Общага · сделано для общежитий Казахстана</span>
          <a href="#" className="group inline-flex items-center gap-1.5 rounded-sm transition-colors hover:text-paper">
            Наверх<ArrowUp size={14} className="transition-transform group-hover:-translate-y-0.5" aria-hidden />
          </a>
        </div>
      </div>

      {/* the sign: the name set as large as the width allows, cut by the bottom edge like lettering on a facade */}
      <div aria-hidden className="pointer-events-none mx-auto max-w-[1320px] px-5 md:px-8">
        <div className="display -mb-[0.18em] flex items-end text-[clamp(3.6rem,0.5rem+14.2vw,14rem)] leading-[0.8] font-semibold tracking-[-0.04em] text-paper/[0.07] select-none">
          Общага
          <span className="mb-[0.1em] ml-[0.08em] inline-block h-[0.56em] w-[0.36em] shrink-0 rounded-[0.08em] border-[0.05em] border-[#52cf9c]/70 bg-[#52cf9c]/15 shadow-[0_0_40px_#52cf9c55]" />
        </div>
      </div>
    </footer>
  );
}
