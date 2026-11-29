import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/app/Logo";
import { cn } from "@/lib/cn";
import { CtaLink } from "./CtaLink";

const CELLS = 7 * 22;

/** Pips that fill up one after another, as a dorm does by September. */
function FillingMosaic() {
  return (
    <div aria-hidden className="grid grid-cols-[repeat(22,1fr)] gap-1.5 opacity-90 [mask-image:linear-gradient(to_right,transparent,black_30%)]">
      {Array.from({ length: CELLS }, (_, i) => {
        const v = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
        const tone = v < 0.12 ? "bg-free" : v < 0.17 ? "bg-leaving" : v < 0.22 ? "bg-booked" : "bg-paper/20";
        return (
          <span key={i} style={{ animationDelay: `${(i % 22) * 60 + Math.floor(i / 22) * 40}ms` }}
            className={cn("fill-in aspect-[3/4] rounded-[3px]", tone)} />
        );
      })}
    </div>
  );
}

export function Closing() {
  return (
    <>
      <section aria-labelledby="cta-title" className="relative overflow-hidden bg-ink text-paper">
        <div className="mx-auto grid max-w-[1240px] items-center gap-12 px-5 py-24 md:px-8 lg:grid-cols-[1fr_1.1fr] lg:py-28">
          <div className="reveal">
            <h2 id="cta-title" className="display text-[clamp(2rem,1.2rem+2.6vw,3.4rem)] leading-[1.05] font-medium">
              Посмотрите на живом примере
            </h2>
            <p className="mt-5 max-w-md text-[16px] leading-relaxed text-paper/70">
              Три общежития и почти 3000 мест: жильцы, брони, долги и чаты уже внутри. Без регистрации — нажмите и смотрите.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <CtaLink href="/demo" look="light" icon={<ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" aria-hidden />}>Открыть демо</CtaLink>
              <CtaLink href="/signin" look="ghostLight">Войти</CtaLink>
            </div>
          </div>
          <FillingMosaic />
        </div>
      </section>

      <footer className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-10 text-[13px] text-muted md:px-8">
        <Logo />
        <span>© {2026} Общага — управление общежитием</span>
      </footer>
    </>
  );
}
