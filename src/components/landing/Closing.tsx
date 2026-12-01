import { ArrowRight } from "lucide-react";
import { CtaLink } from "./CtaLink";
import { FacadeArt } from "./FacadeArt";

/** The night facade: the one dark place of the page, and the way into the demo. */
export function Closing() {
  return (
    <section aria-labelledby="cta-title" className="relative overflow-hidden bg-[linear-gradient(to_bottom,#141a28,#2a3350)] text-paper">
      <div className="mx-auto grid max-w-[1320px] items-end gap-10 px-5 pt-24 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:pt-28">
        <div className="reveal pb-16 lg:pb-28">
          <p className="eyebrow text-paper/50">Живое демо</p>
          <h2 id="cta-title" className="display mt-4 text-[clamp(2.1rem,1.2rem+3vw,4rem)] leading-[1.02] font-medium">
            Зайдите в общежитие, где уже живут
          </h2>
          <p className="mt-5 max-w-md text-[16px] leading-relaxed text-paper/70">
            Три общежития с жильцами, бронями, долгами и чатами. Без регистрации: нажмите и попробуйте заселить, принять оплату, выселить.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <CtaLink href="/demo" look="light" icon={<ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" aria-hidden />}>Открыть демо</CtaLink>
            <CtaLink href="/signin" look="ghostLight">Войти</CtaLink>
          </div>
          <div className="mt-8 flex gap-5 text-[12.5px] text-paper/60">
            <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[2px] bg-[#52cf9c] shadow-[0_0_8px_#52cf9c]" />есть свободные места</span>
            <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[2px] bg-[#f2c46d]" />живут</span>
          </div>
        </div>
        <FacadeArt hasSky={false} className="block h-auto w-full max-w-[640px] justify-self-end" />
      </div>
    </section>
  );
}
