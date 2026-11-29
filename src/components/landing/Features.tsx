import { BellRing, Building2, CalendarRange, Crown, MessageCircle, UserCog, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { BedPip } from "@/components/ui/BedPip";
import { cn } from "@/lib/cn";
import type { BedStatus } from "@/lib/types";
import { FacadeArt } from "./FacadeArt";

const LEGEND: { status: BedStatus; label: string; hasDebt?: boolean }[] = [
  { status: "free", label: "Свободно" },
  { status: "booked", label: "Бронь" },
  { status: "busy", label: "Занято" },
  { status: "leaving", label: "Скоро выезд" },
  { status: "blocked", label: "Не сдаётся" },
  { status: "busy", label: "Долг", hasDebt: true },
];

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="mx-auto max-w-[1240px] scroll-mt-20 px-5 pb-28 md:px-8">
      <div className="reveal mb-12 grid gap-4 md:grid-cols-[1fr_1fr] md:items-end">
        <h2 id="features-title" className="display text-[clamp(1.9rem,1.2rem+2.2vw,3.1rem)] leading-[1.08] font-medium">
          Всё общежитие —<br />как на ладони
        </h2>
        <p className="max-w-md text-[16px] leading-relaxed text-ink-2 md:justify-self-end">
          Вместо тетради, Excel и сотни чатов — одно окно, где у каждой кровати есть статус, у каждого жильца — срок, а у каждого долга — напоминание.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-6">
        <Card className="lg:col-span-4" icon={<CalendarRange size={18} />} title="Шахматка мест"
          text="Этажи, квартиры, комнаты и кровати. Свободные места на нужные даты находятся одним фильтром — «с 1 сентября по 31 мая».">
          <div className="mt-6 grid gap-5 md:grid-cols-[1fr_auto] md:items-end">
            <ul className="grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3">
              {LEGEND.map((l) => (
                <li key={l.label} className="flex items-center gap-2.5 text-[13.5px]">
                  <BedPip status={l.status} hasDebt={l.hasDebt} className="h-4 w-3" />
                  {l.label}
                </li>
              ))}
            </ul>
            <div className="rounded-md border border-line bg-paper/60 px-4 py-3 text-[13px]">
              <div className="text-muted">Свободно на срок</div>
              <div className="mt-0.5 font-medium">1 сен — 31 мая · <span className="text-free">23 места</span></div>
            </div>
          </div>
        </Card>

        <article className="reveal relative flex flex-col overflow-hidden rounded-xl bg-[#141a28] text-paper lg:col-span-2 lg:row-span-2">
          <div className="relative aspect-[32/25] lg:aspect-auto lg:min-h-[300px] lg:flex-1">
            <FacadeArt className="absolute inset-0 h-full w-full" />
            <div aria-hidden className="absolute top-[12%] left-[7%] w-[150px] rounded-md bg-surface p-2.5 text-[11px] text-ink shadow-float">
              <div className="flex justify-between font-semibold"><span>Кв. 24</span><span className="text-booked">М</span></div>
              <div className="mt-1.5 flex gap-[3px]">
                <span className="h-3 w-2 rounded-[2px] border-[1.5px] border-free bg-free-tint" />
                <span className="h-3 w-2 rounded-[2px] border-[1.5px] border-free bg-free-tint" />
                <span className="h-3 w-2 rounded-[2px] bg-busy" /><span className="h-3 w-2 rounded-[2px] bg-busy" />
              </div>
              <div className="mt-1.5 text-muted">Свободно <b className="text-free">2</b> · оплатили 2 из 2</div>
            </div>
          </div>
          <div className="p-6 pt-5">
            <div className="flex items-center gap-2 text-paper/60"><Building2 size={18} aria-hidden /><span className="eyebrow text-paper/60">Здание</span></div>
            <h3 className="mt-3 text-[19px] font-semibold">Корпус с улицы</h3>
            <p className="mt-2 text-[14.5px] leading-relaxed text-paper/70">
              Окна светятся зелёным там, где есть свободные места. Наведите на окно — увидите квартиру, жильцов и кто оплатил.
            </p>
            <div className="mt-5 flex gap-4 text-[12.5px] text-paper/70">
              <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[2px] bg-[#52cf9c] shadow-[0_0_8px_#52cf9c]" />свободно</span>
              <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[2px] bg-[#f2c46d]" />живут</span>
            </div>
          </div>
        </article>

        <Card className="lg:col-span-2" icon={<Wallet size={18} />} title="Кто не заплатил — видно сразу"
          text="Долги, авансы и поступления за месяц. Для владельца — по всем объектам.">
          <ul className="mt-5 grid gap-2 text-[13.5px]">
            {[["Смагулова К.", "90 000 ₸", "59 дней"], ["Галиева С.", "76 000 ₸", "58 дней"]].map(([n, sum, days]) => (
              <li key={n} className="flex items-center justify-between gap-3 rounded-md bg-paper/70 px-3 py-2">
                <span className="truncate font-medium">{n}</span>
                <span className="tnum shrink-0 text-debt">{sum} · {days}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-sm border border-line px-2.5 py-1.5 text-[12.5px] font-medium">
            <BellRing size={13} aria-hidden />Напомнить всем в WhatsApp
          </div>
        </Card>

        <Card className="lg:col-span-2" icon={<MessageCircle size={18} />} title="WhatsApp жильцов в одном окне"
          text="Переписка привязана к жильцу и месту. Не нужно искать, кто такой «+7 705…».">
          <div className="mt-5 grid gap-2 text-[13.5px]">
            <p className="max-w-[85%] rounded-[14px] rounded-bl-[4px] bg-paper-2 px-3 py-2">Здравствуйте! Можно продлить до июня?</p>
            <p className="max-w-[85%] justify-self-end rounded-[14px] rounded-br-[4px] bg-ink px-3 py-2 text-paper">Продлили до 30 июня. Оплата — 90 000 ₸ через Kaspi</p>
          </div>
        </Card>

        <Card className="lg:col-span-3" icon={<Crown size={18} />} title="Владелец и администраторы"
          text="Владелец видит все объекты, деньги и аналитику. Администратор — только своё общежитие: заселяет, принимает оплаты, отвечает жильцам.">
          <div className="mt-5 grid grid-cols-2 gap-2 text-[13px]">
            <RoleTile icon={<Crown size={15} />} name="Владелец" items={["Все объекты", "Деньги и долги", "Аналитика"]} />
            <RoleTile icon={<UserCog size={15} />} name="Администратор" items={["Своё общежитие", "Заселение и оплаты", "Чаты"]} />
          </div>
        </Card>

        <Card className="lg:col-span-3" title="Сделано для Казахстана"
          text="Тенге, ИИН жильцов, Kaspi и наличные, мужские и женские квартиры, подъезды и микрорайоны — всё, как устроены общежития здесь.">
          <ul className="mt-5 flex flex-wrap gap-2 text-[13px] font-medium">
            {["Kaspi", "Наличные", "Переводы", "ИИН", "₸", "М / Ж квартиры", "Несколько корпусов"].map((t) => (
              <li key={t} className="rounded-full border border-line bg-paper/60 px-3 py-1.5">{t}</li>
            ))}
          </ul>
        </Card>
      </div>
    </section>
  );
}

function Card({ icon, title, text, className, children }: { icon?: ReactNode; title: string; text: string; className?: string; children?: ReactNode }) {
  return (
    <article className={cn("reveal rounded-xl border border-line bg-surface p-6 shadow-card transition-shadow duration-(--duration-normal) hover:shadow-float md:p-7", className)}>
      {icon && <div className="grid size-9 place-items-center rounded-full bg-paper-2 text-ink" aria-hidden>{icon}</div>}
      <h3 className={cn("text-[19px] font-semibold", icon && "mt-4")}>{title}</h3>
      <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-ink-2">{text}</p>
      {children}
    </article>
  );
}

function RoleTile({ icon, name, items }: { icon: ReactNode; name: string; items: string[] }) {
  return (
    <div className="rounded-md bg-paper/70 p-3">
      <div className="flex items-center gap-1.5 font-semibold">{icon}{name}</div>
      <ul className="mt-2 grid gap-1 text-muted">
        {items.map((i) => <li key={i}>{i}</li>)}
      </ul>
    </div>
  );
}
