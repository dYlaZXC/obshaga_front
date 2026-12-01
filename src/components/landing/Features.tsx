import { Building2, Crown, Home, LayoutGrid, MessageCircle, Smartphone, UserCog, Users } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { countMatching, sampleBuilding } from "@/lib/landing/sample";
import { SampleTile } from "./sample-ui";

/** «Возможности»: everything around the board, as a bento of small app pieces. */

const PROPERTIES = [
  { name: "Общежитие на Сатпаева", beds: "1 200 мест", share: 91 },
  { name: "Студгородок, корпуса 1–4", beds: "860 мест", share: 84 },
  { name: "Дом на Абая", beds: "140 мест", share: 76 },
];

const PHONE_BUILDING = sampleBuilding(6, 2, 5);
const PHONE_NAV = [
  { icon: Home, label: "Главная" },
  { icon: LayoutGrid, label: "Шахматка", isActive: true },
  { icon: Users, label: "Жильцы" },
  { icon: MessageCircle, label: "Чаты" },
];

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="mx-auto max-w-[1320px] scroll-mt-20 px-5 py-24 md:px-8 lg:py-28">
      <h2 id="features-title" className="reveal display max-w-3xl text-[clamp(1.9rem,1.1rem+2.4vw,3.3rem)] leading-[1.05] font-medium">
        Одно окно на все общежития
      </h2>

      <div className="mt-12 grid gap-4 lg:grid-cols-6">
        <Card className="lg:col-span-4" icon={<Building2 size={18} />} title="Несколько объектов и корпусов"
          text="Владелец видит все общежития сразу: заполняемость, долги, свободные места. Корпус добавляется по описанию — шахматка строится сама.">
          <ul className="mt-6 grid gap-3">
            {PROPERTIES.map((p) => (
              <li key={p.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 text-[13.5px]">
                <span className="truncate font-medium">{p.name}</span>
                <span className="tnum text-muted">{p.beds} · <b className="font-semibold text-ink">{p.share}%</b></span>
                <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-paper-2" role="meter" aria-label={`Заполнено: ${p.name}`} aria-valuenow={p.share} aria-valuemin={0} aria-valuemax={100}>
                  <span className="block h-full rounded-full bg-busy" style={{ width: `${p.share}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <article className="reveal flex flex-col items-center overflow-hidden rounded-xl bg-ink px-6 pt-7 text-paper lg:col-span-2 lg:row-span-3">
          <div className="self-start">
            <div className="flex items-center gap-2 text-paper/60"><Smartphone size={18} aria-hidden /><span className="eyebrow text-paper/60">С телефона</span></div>
            <h3 className="mt-3 text-[19px] font-semibold">Администратор с телефоном в руке</h3>
            <p className="mt-2 text-[14.5px] leading-relaxed text-paper/70">Заселить, принять оплату, отметить уборку — прямо в коридоре.</p>
          </div>
          <div aria-hidden className="mt-auto w-[250px] max-w-full translate-y-px pt-8 rounded-t-[34px] border-[6px] border-b-0 border-[#2c2b27] bg-paper p-3 pb-0 text-ink">
            <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-ink/15" />
            <div className="text-[13px] font-semibold">Шахматка</div>
            <div className="mt-2 grid grid-cols-3 gap-1 text-center text-[10px]">
              <span className="rounded bg-free-tint py-1 font-semibold text-free">{countMatching(PHONE_BUILDING, "free")} своб.</span>
              <span className="rounded bg-booked-tint py-1 font-semibold text-booked">{countMatching(PHONE_BUILDING, "booked")} бронь</span>
              <span className="rounded bg-debt-tint py-1 font-semibold text-debt">{countMatching(PHONE_BUILDING, "debt")} долг</span>
            </div>
            <div className="mt-2 grid gap-1">
              {PHONE_BUILDING.map((row) => (
                <div key={row[0].floor} className="grid grid-cols-2 gap-1">
                  {row.map((apt) => <SampleTile key={apt.number} apt={apt} pipClass="w-[9px]" />)}
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-4 border-t border-line pt-2 pb-3 text-[9.5px]">
              {PHONE_NAV.map(({ icon: Icon, label, isActive }) => (
                <span key={label} className={cn("grid justify-items-center gap-0.5", isActive ? "font-semibold text-ink" : "text-muted")}><Icon size={14} />{label}</span>
              ))}
            </div>
          </div>
        </article>

        <Card className="lg:col-span-2" icon={<Crown size={18} />} title="Владелец и администраторы"
          text="Администратору — только его общежития. Деньги и сотрудники — у владельца.">
          <div className="mt-5 grid grid-cols-2 gap-2 text-[13px]">
            <RoleTile icon={<Crown size={15} />} name="Владелец" items={["Все объекты", "Деньги", "Сотрудники"]} />
            <RoleTile icon={<UserCog size={15} />} name="Админ" items={["Свои общежития", "Заселение", "Оплаты"]} />
          </div>
        </Card>

        <Card className="lg:col-span-2" icon={<MessageCircle size={18} />} title="Переписка с жильцами"
          text="Сообщения привязаны к жильцу и его месту, напоминания — по шаблону.">
          <div className="mt-5 grid gap-2 text-[13px]">
            <p className="max-w-[88%] rounded-[14px] rounded-bl-[4px] bg-paper-2 px-3 py-2">Здравствуйте! Можно продлить до июня?</p>
            <p className="max-w-[88%] justify-self-end rounded-[14px] rounded-br-[4px] bg-ink px-3 py-2 text-paper">Продлили до 30 июня. Оплата — 45 000 ₸</p>
          </div>
          <span className="mt-4 inline-block rounded-full bg-leaving-tint px-2.5 py-1 text-[12px] font-medium text-leaving-ink">Отправка через WhatsApp — скоро</span>
        </Card>

        <Card className="lg:col-span-4" title="Сделано для Казахстана"
          text="Тенге, ИИН, Kaspi и наличные, мужские и женские квартиры, подъезды и корпуса — как устроены общежития здесь.">
          <ul className="mt-5 flex flex-wrap gap-2 text-[13px] font-medium">
            {["₸", "ИИН", "Kaspi", "Наличные", "Переводы", "М / Ж квартиры", "Подъезды и корпуса", "Импорт из Excel"].map((t) => (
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
