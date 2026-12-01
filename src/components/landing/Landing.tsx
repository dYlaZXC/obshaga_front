import Link from "next/link";
import { Logo } from "@/components/app/Logo";
import { AdminDay } from "./AdminDay";
import { BoardPlayground } from "./BoardPlayground";
import { CareSection } from "./CareSection";
import { Closing } from "./Closing";
import { CtaLink } from "./CtaLink";
import { Features } from "./Features";
import { Footer } from "./Footer";
import { Hero } from "./Hero";
import { MoneySection } from "./MoneySection";
import { Steps } from "./Steps";

const SECTIONS = [
  { href: "#board", label: "Шахматка" },
  { href: "#day", label: "Один день" },
  { href: "#money", label: "Деньги" },
  { href: "#features", label: "Возможности" },
];

/** Public front page: the product shown working, and the way into the demo or the app. */
export function Landing() {
  return (
    <div className="overflow-x-clip">
      <header className="sticky top-0 z-40 border-b border-line/60 bg-paper/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-6 px-5 md:px-8">
          <Link href="/" aria-label="Общага — главная" className="rounded-md"><Logo /></Link>
          <nav aria-label="Разделы" className="ml-4 hidden gap-6 text-sm text-ink-2 md:flex">
            {SECTIONS.map((s) => <a key={s.href} href={s.href} className="transition-colors hover:text-ink">{s.label}</a>)}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <CtaLink href="/signin" look="secondary" size="md" className="hidden border-transparent bg-transparent sm:inline-flex">Войти</CtaLink>
            <CtaLink href="/demo" size="md">Демо</CtaLink>
          </div>
        </div>
      </header>
      <main>
        <Hero />
        <BoardPlayground />
        <AdminDay />
        <MoneySection />
        <CareSection />
        <Features />
        <Steps />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}
