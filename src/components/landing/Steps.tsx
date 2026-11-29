import type { ReactNode } from "react";
import { BedPip } from "@/components/ui/BedPip";

/** "Как начать": the three things a new owner does, in the app's own words. */
export function Steps() {
  return (
    <section id="start" aria-labelledby="start-title" className="border-y border-line bg-surface/60 py-24">
      <div className="mx-auto max-w-[1240px] scroll-mt-20 px-5 md:px-8">
        <h2 id="start-title" className="reveal display max-w-2xl text-[clamp(1.9rem,1.2rem+2.2vw,3.1rem)] leading-[1.08] font-medium">
          С чего начать
        </h2>
        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
          <Step n={1} title="Опишите здание" text="Этажи, подъезды, квартиры на этаже и комнаты. Шахматка соберётся сама — сразу видно, сколько мест.">
            <dl className="grid grid-cols-2 gap-2 text-[13px]">
              {[["Этажей", "9"], ["Подъездов", "3"], ["Квартир на этаже", "3"], ["Комнаты", "3 + 3 + 2"]].map(([k, v]) => (
                <div key={k} className="rounded-md border border-line bg-surface px-3 py-2">
                  <dt className="text-muted">{k}</dt>
                  <dd className="tnum font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </Step>
          <Step n={2} title="Заселите жильцов" text="Выберите место, укажите срок и цену. Брони, продления, переселения и выезды — в карточке жильца.">
            <div className="flex items-center gap-3 rounded-md border border-line bg-surface px-3 py-3 text-[13px]">
              <span className="flex gap-1"><BedPip status="free" className="h-4 w-3" /><span className="self-center text-faint">→</span><BedPip status="booked" className="h-4 w-3" /><span className="self-center text-faint">→</span><BedPip status="busy" className="h-4 w-3" /></span>
              <span className="text-ink-2">свободно → бронь → живёт</span>
            </div>
          </Step>
          <Step n={3} title="Принимайте оплаты" text="Kaspi, наличные или перевод. Долги и авансы считаются сами, напоминания уходят в WhatsApp.">
            <div className="flex items-center justify-between rounded-md border border-line bg-surface px-3 py-3 text-[13px]">
              <span className="text-ink-2">Оплачено до</span>
              <span className="font-semibold">30 июня <span className="text-free">✓</span></span>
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
