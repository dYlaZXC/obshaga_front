import { ArrowDown, Check } from "lucide-react";
import type { ReactNode } from "react";
import { BedPip } from "@/components/ui/BedPip";

/** «С чего начать»: the three things a new owner does, in the app's own words. */

const SHEET = [
  ["Ахметов Данияр", "+7 701 …", "кв. 4 · к. 1", "01.09"],
  ["Касымова Асель", "+7 747 …", "кв. 5 · к. 2", "15.09"],
  ["Оспанов Арман", "+7 775 …", "кв. 7 · к. 1", "03.10"],
];

export function Steps() {
  return (
    <section id="start" aria-labelledby="start-title" className="scroll-mt-20 border-t border-line bg-surface py-24 lg:py-28">
      <div className="mx-auto max-w-[1320px] px-5 md:px-8">
        <h2 id="start-title" className="reveal display max-w-2xl text-[clamp(1.9rem,1.1rem+2.4vw,3.3rem)] leading-[1.05] font-medium">С чего начать</h2>
        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
          <Step n={1} title="Опишите здание" text="Этажи, подъезды, квартиры и комнаты. Шахматка соберётся сама, с ценами по размеру комнаты.">
            <dl className="grid grid-cols-2 gap-2 text-[13px]">
              {[["Этажей", "9"], ["Подъездов", "3"], ["Квартир на этаже", "4"], ["Комнаты", "2 + 3 + 4"]].map(([k, v]) => (
                <div key={k} className="rounded-md border border-line bg-paper/50 px-3 py-2">
                  <dt className="text-muted">{k}</dt>
                  <dd className="tnum font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </Step>
          <Step n={2} title="Перенесите жильцов из Excel" text="Загрузите таблицу: столбцы найдутся по заголовкам, уже внесённые оплаты перенесутся.">
            <div className="overflow-hidden rounded-md border border-line text-[12px]">
              <div className="grid grid-cols-[1.4fr_1fr_1fr_0.7fr] gap-2 bg-paper-2 px-3 py-1.5 font-semibold text-ink-2">
                <span>ФИО</span><span>Телефон</span><span>Место</span><span>Заезд</span>
              </div>
              {SHEET.map((row) => (
                <div key={row[0]} className="grid grid-cols-[1.4fr_1fr_1fr_0.7fr] gap-2 border-t border-line px-3 py-1.5">
                  {row.map((c) => <span key={c} className="truncate">{c}</span>)}
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2 text-[13px] text-ink-2">
              <ArrowDown size={14} className="text-muted" aria-hidden />
              <span className="flex gap-1">{Array.from({ length: 6 }, (_, i) => <BedPip key={i} status="busy" className="h-3.5 w-2.5" />)}</span>
              жильцы на своих местах
            </div>
          </Step>
          <Step n={3} title="Работайте" text="Заселяйте, принимайте оплаты, добавьте администраторов — каждому только его общежития.">
            <div className="flex items-center justify-between rounded-md border border-line bg-paper/50 px-3 py-3 text-[13px]">
              <span className="text-ink-2">Оплачено до</span>
              <span className="flex items-center gap-1.5 font-semibold">14 января <Check size={15} className="text-free" aria-hidden /></span>
            </div>
          </Step>
        </ol>
      </div>
    </section>
  );
}

function Step({ n, title, text, children }: { n: number; title: string; text: string; children: ReactNode }) {
  return (
    <li className="reveal grid content-start gap-4">
      <span className="display text-[44px] leading-none font-medium text-line-strong" aria-hidden>0{n}</span>
      <h3 className="text-[19px] font-semibold">{title}</h3>
      <p className="text-[14.5px] leading-relaxed text-ink-2">{text}</p>
      {children}
    </li>
  );
}
