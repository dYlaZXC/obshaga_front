import { ArrowRight, Check } from "lucide-react";
import { AppWindow } from "./AppWindow";
import { CtaLink } from "./CtaLink";
import { ProductVideo } from "./ProductVideo";

const FACTS = ["Работает в браузере и с телефона", "Kaspi, наличные и переводы", "Несколько общежитий и сотрудников"];

/**
 * First screen: the offer, then the app itself, large. Computers get the video
 * of the real demo; phones the live window, which fits a narrow screen.
 */
export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative isolate">
      {/* drafting-paper grid: the architectural note of the page, fading out under the window */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(var(--color-line)_1px,transparent_1px),linear-gradient(90deg,var(--color-line)_1px,transparent_1px)] bg-[size:48px_48px] opacity-50 [mask-image:radial-gradient(90%_70%_at_50%_0%,black,transparent_75%)]" />

      <div className="mx-auto max-w-[1320px] px-5 pt-12 md:px-8 lg:pt-20">
        <p className="eyebrow mb-5">Система управления общежитиями</p>
        <h1 id="hero-title" className="display text-[clamp(2.3rem,0.9rem+4.2vw,5rem)] leading-[1.02] font-medium">
          Каждое место.
          <span aria-hidden className="mx-[0.1em] hidden h-[0.6em] sm:inline-block w-[0.4em] translate-y-[-0.03em] rounded-[0.09em] border-[0.06em] border-free bg-free-tint align-baseline" />
          <br />Каждый жилец.<br /><span className="text-ink-2">Всё под контролем.</span>
        </h1>
        <div className="mt-8 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end lg:mt-10">
          <div>
            <p className="max-w-[34rem] text-[17px] leading-relaxed text-ink-2 md:text-lg">
              Заселение, оплаты, долги, брони и уборка всех ваших общежитий — в одном окне. Видно, где свободно, кто съезжает и кто не заплатил.
            </p>
            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-[13.5px] text-muted">
              {FACTS.map((f) => (
                <li key={f} className="flex items-center gap-2"><Check size={14} className="text-free" aria-hidden />{f}</li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap gap-3">
            <CtaLink href="/demo" icon={<ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" aria-hidden />}>Посмотреть демо</CtaLink>
            <CtaLink href="/signin" look="secondary">Войти</CtaLink>
          </div>
        </div>

        <div className="relative mt-12 lg:mt-16">
          <div aria-hidden className="absolute -inset-x-10 -top-10 -bottom-4 -z-10 bg-[radial-gradient(50%_60%_at_50%_30%,var(--color-free-tint),transparent_70%)] opacity-80" />
          <ProductVideo className="hidden lg:block" />
          <div className="lg:hidden"><AppWindow /></div>
          <p className="sr-only">Пример приложения: шахматка корпуса по этажам и квартирам, у каждого места свой статус — свободно, бронь, занято, скоро выезд, долг; заселение, оплата, отметка о ремонте.</p>
          <p className="mt-3 text-right text-[12px] text-faint">
            <span className="lg:hidden">Пример с условными данными</span>
            <span className="hidden lg:inline">Настоящее демо с условными жильцами · без звука</span>
          </p>
        </div>
      </div>
    </section>
  );
}
