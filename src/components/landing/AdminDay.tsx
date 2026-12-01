"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { BedPip } from "@/components/ui/BedPip";
import { cn } from "@/lib/cn";
import type { BedStatus } from "@/lib/types";

/**
 * «Один день администратора»: five real actions of the app on one room —
 * check-in, payment, extension, departure, cleaning. Plays by itself until the
 * visitor picks a step; still for reduced motion.
 */

type Bed = { status: BedStatus; hasDebt?: boolean; isDirty?: boolean; who: string };
type Step = { time: string; tab: string; title: string; target: number; beds: Bed[]; fields: [string, string][]; action: string; result: string };

const PLAY_MS = 4500;

const STEPS: Step[] = [
  {
    time: "09:12", tab: "Заселение", title: "Заселить на место", target: 1,
    beds: [{ status: "leaving", who: "Нурланов Е." }, { status: "busy", who: "Ермеков Т." }, { status: "busy", hasDebt: true, who: "Сапаров А." }],
    fields: [["Жилец", "Ермеков Тимур"], ["Телефон", "+7 701 555 12 34"], ["Срок", "с сегодня до 31 мая"], ["Цена", "45 000 ₸ в месяц"], ["Оплата сразу", "45 000 ₸ · Kaspi"]],
    action: "Заселить", result: "Ермеков Т. заселён, оплачено на месяц вперёд",
  },
  {
    time: "11:40", tab: "Оплата", title: "Принять оплату", target: 2,
    beds: [{ status: "leaving", who: "Нурланов Е." }, { status: "busy", who: "Ермеков Т." }, { status: "busy", who: "Сапаров А." }],
    fields: [["Жилец", "Сапаров Арман"], ["Долг", "45 000 ₸ · 6 дней"], ["Сумма", "45 000 ₸"], ["Способ", "Kaspi"]],
    action: "Принять оплату", result: "Долг погашен, оплачено до 14-го",
  },
  {
    time: "14:05", tab: "Продление", title: "Продлить проживание", target: 2,
    beds: [{ status: "leaving", who: "Нурланов Е." }, { status: "busy", who: "Ермеков Т." }, { status: "busy", who: "Сапаров А." }],
    fields: [["Жилец", "Сапаров Арман"], ["Было", "выезд 31 января"], ["Стало", "выезд 30 июня"], ["Место", "свободно на весь срок"]],
    action: "Продлить", result: "Продлено до 30 июня, бронь следующего гостя не задета",
  },
  {
    time: "16:30", tab: "Выезд", title: "Выселить", target: 0,
    beds: [{ status: "free", isDirty: true, who: "Свободно" }, { status: "busy", who: "Ермеков Т." }, { status: "busy", who: "Сапаров А." }],
    fields: [["Жилец", "Нурланов Ерлан"], ["Выезд", "сегодня"], ["Аванс", "12 000 ₸ за неиспользованные дни"], ["Вернуть", "наличными"]],
    action: "Выселить", result: "Место свободно и отмечено «Нужна уборка»",
  },
  {
    time: "18:10", tab: "Уборка", title: "Отметить уборку", target: 0,
    beds: [{ status: "free", who: "Свободно" }, { status: "busy", who: "Ермеков Т." }, { status: "busy", who: "Сапаров А." }],
    fields: [["Место", "кв. 12 · комната 2 · место 1"], ["Отметка", "Выезд · Администратор"]],
    action: "Убрано", result: "Место готово к заезду",
  },
];

export function AdminDay() {
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const step = STEPS[index];

  useEffect(() => {
    if (!isPlaying || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % STEPS.length), PLAY_MS);
    return () => window.clearTimeout(id);
  }, [index, isPlaying]);

  const choose = (i: number) => {
    setIsPlaying(false);
    setIndex(i);
  };

  return (
    <section id="day" aria-labelledby="day-title" className="mx-auto max-w-[1320px] scroll-mt-20 px-5 py-24 md:px-8 lg:py-28">
      <div className="reveal grid gap-4 md:grid-cols-2 md:items-end">
        <h2 id="day-title" className="display text-[clamp(1.9rem,1.1rem+2.4vw,3.3rem)] leading-[1.05] font-medium">Один день администратора</h2>
        <p className="max-w-md text-[16px] leading-relaxed text-ink-2 md:justify-self-end">
          Каждое действие — пара полей. Даты, долги и пересечения броней система проверяет сама.
        </p>
      </div>

      <div role="tablist" aria-label="Шаги дня" className="mt-10 grid grid-cols-5 gap-1.5 sm:gap-2"
        onKeyDown={(e) => {
          const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!delta) return;
          const next = (index + delta + STEPS.length) % STEPS.length;
          choose(next);
          document.getElementById(`day-tab-${next}`)?.focus();
        }}>
        {STEPS.map((s, i) => {
          const isOn = i === index;
          return (
            <button key={s.tab} type="button" role="tab" id={`day-tab-${i}`} aria-selected={isOn} aria-controls="day-panel" tabIndex={isOn ? 0 : -1} onClick={() => choose(i)}
              className={cn("relative overflow-hidden rounded-md border px-2 pt-2 pb-2.5 text-left transition-colors duration-(--duration-fast) sm:px-3",
                isOn ? "border-ink bg-surface" : "border-line bg-paper/40 hover:border-line-strong")}>
              <span className="tnum block text-[11px] text-muted">{s.time}</span>
              <span className={cn("block truncate text-[12.5px] font-semibold sm:text-[14px]", !isOn && "text-ink-2")}>{s.tab}</span>
              {isOn && isPlaying && <span key={index} aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-ink motion-safe:animate-grow" />}
            </button>
          );
        })}
      </div>

      <div id="day-panel" role="tabpanel" aria-labelledby={`day-tab-${index}`} className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="grid place-items-center rounded-xl border border-line bg-surface p-6 sm:p-10">
          <div className="w-full max-w-[420px]">
            <div className="mb-4 flex items-baseline justify-between">
              <span className="text-[15px] font-semibold">кв. 12 · комната 2</span>
              <span className="text-[12.5px] text-muted">3-местная</span>
            </div>
            <ul className="grid grid-cols-3 gap-3">
              {step.beds.map((bed, i) => (
                <li key={i} className={cn("grid justify-items-center gap-2 rounded-lg border p-3 transition-[border-color,box-shadow] duration-(--duration-normal)",
                  i === step.target ? "border-ink shadow-float" : "border-line")}>
                  <BedPip status={bed.status} hasDebt={bed.hasDebt} isDirty={bed.isDirty} className="h-20 w-14 rounded-[8px] transition-colors duration-500" />
                  <span className="w-full truncate text-center text-[12px] font-medium">{bed.who}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div key={index} className="animate-rise rounded-xl border border-line bg-surface p-6 shadow-card sm:p-8">
          <div className="eyebrow">Сегодня, {step.time}</div>
          <h3 className="mt-1.5 text-[21px] font-semibold">{step.title}</h3>
          <dl className="mt-5 grid gap-2 text-[14px]">
            {step.fields.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[120px_minmax(0,1fr)] gap-3 border-b border-line/70 pb-2 last:border-0">
                <dt className="text-muted">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="inline-flex h-10 items-center rounded-md bg-ink px-4 text-[14px] font-medium text-paper">{step.action}</span>
            <span className="flex items-center gap-1.5 text-[13px] text-free"><Check size={15} aria-hidden />{step.result}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
