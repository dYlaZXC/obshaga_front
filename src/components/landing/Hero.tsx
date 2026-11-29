import { ArrowRight, Check } from "lucide-react";
import { CtaLink } from "./CtaLink";
import { LiveBoard } from "./LiveBoard";

const FACTS = ["Без установки — в браузере", "Удобно с телефона", "Kaspi, наличные и переводы"];

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative mx-auto grid max-w-[1240px] items-center gap-14 px-5 pt-10 pb-24 md:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pt-16 lg:pb-24">
      <div>
        <p className="eyebrow mb-5">Для владельцев и администраторов общежитий</p>
        <h1 id="hero-title" className="display text-[clamp(2.5rem,1.1rem+4.6vw,5rem)] leading-[1.02] font-medium">
          Каждое
          <span aria-hidden className="mx-[0.12em] inline-block h-[0.62em] w-[0.42em] translate-y-[-0.02em] rounded-[0.09em] border-[0.06em] border-free bg-free-tint align-baseline" />
          место —<br />на своём месте
        </h1>
        <p className="mt-7 max-w-[34rem] text-[17px] leading-relaxed text-ink-2 md:text-lg">
          Шахматка мест, жильцы, оплаты и WhatsApp в одном окне. Видно, где свободно, кто съезжает и кто не заплатил — без тетрадей и таблиц.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <CtaLink href="/demo" icon={<ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" aria-hidden />}>Посмотреть демо</CtaLink>
          <CtaLink href="/signin" look="secondary">Войти</CtaLink>
        </div>
        <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] text-muted">
          {FACTS.map((f) => (
            <li key={f} className="flex items-center gap-1.5"><Check size={14} className="text-free" aria-hidden />{f}</li>
          ))}
        </ul>
      </div>

      <div className="relative mx-auto w-full max-w-[560px] lg:mr-0">
        <div aria-hidden className="absolute -inset-8 -z-10 rounded-[40px] bg-[radial-gradient(60%_60%_at_60%_40%,var(--color-free-tint),transparent_70%)]" />
        <LiveBoard />
        <p className="sr-only">Пример шахматки: квартиры по этажам, у каждой кровати свой цвет — свободно, бронь, занято, скоро выезд. Рядом появляются события дня: брони, заселения, оплаты через Kaspi.</p>
      </div>
    </section>
  );
}
