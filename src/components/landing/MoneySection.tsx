import { money, moneyShort } from "@/lib/format";
import { prng } from "@/lib/landing/sample";

/**
 * «Деньги»: a month of a fictional 400-bed dorm. Rent is due from each
 * resident's check-in day, so payments spread over the month with a peak
 * at the start.
 */

const DAYS = 30;
const PEAKS: Record<number, number> = { 1: 2.4, 2: 1.6, 10: 1.4, 15: 1.7, 25: 1.3 };

const PAYMENTS = (() => {
  const rnd = prng(2026);
  return Array.from({ length: DAYS }, (_, i) => Math.round(((380 + rnd() * 340) * (PEAKS[i + 1] ?? 1)) / 5) * 5_000);
})();
const TOTAL = PAYMENTS.reduce((s, v) => s + v, 0);
const MAX = Math.max(...PAYMENTS);
/** The chart's top: the next half million above the tallest day. */
const Y_MAX = Math.ceil(MAX / 500_000) * 500_000;
const GRID = [1_000_000, 2_000_000].filter((v) => v < Y_MAX);
const BEST_DAY = PAYMENTS.indexOf(MAX) + 1;

const DEBTORS = [
  ["Смагулова К.", 90_000, 23],
  ["Утепов Р.", 45_000, 9],
  ["Галиева С.", 38_000, 4],
] as const;

export function MoneySection() {
  return (
    <section id="money" aria-labelledby="money-title" className="mx-auto max-w-[1320px] scroll-mt-20 px-5 pb-24 md:px-8 lg:pb-28">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
        <div className="reveal">
          <h2 id="money-title" className="display text-[clamp(1.9rem,1.1rem+2.4vw,3.3rem)] leading-[1.05] font-medium">Деньги без тетради</h2>
          <p className="mt-5 max-w-md text-[16px] leading-relaxed text-ink-2">
            Каждый платит со своего дня заселения. Система сама считает, кто оплатил, у кого аванс и кто просрочил.
          </p>
          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6">
            <div className="col-span-2">
              <dt className="text-[13px] text-muted">Поступило за ноябрь</dt>
              <dd className="display tnum mt-1 text-[clamp(2rem,1.4rem+2vw,3rem)] font-medium">{moneyShort(TOTAL)}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-muted">Долги</dt>
              <dd className="tnum mt-0.5 text-[22px] font-semibold text-debt">{money(1_215_000)}</dd>
              <dd className="text-[12.5px] text-muted">27 жильцов</dd>
            </div>
            <div>
              <dt className="text-[13px] text-muted">Авансы</dt>
              <dd className="tnum mt-0.5 text-[22px] font-semibold">{money(2_340_000)}</dd>
              <dd className="text-[12.5px] text-muted">оплачено вперёд</dd>
            </div>
          </dl>
          <ul className="mt-7 flex flex-wrap gap-2 text-[13px]">
            {["Kaspi 64%", "Наличные 24%", "Переводы 12%"].map((t) => (
              <li key={t} className="rounded-full border border-line bg-surface px-3 py-1.5">{t}</li>
            ))}
          </ul>
        </div>

        <div className="grid content-start gap-4">
          <figure className="reveal rounded-xl border border-line bg-surface p-5 shadow-card sm:p-6">
            <figcaption className="flex items-baseline justify-between gap-3">
              <span className="text-[15px] font-semibold">Поступления по дням</span>
              <span className="text-[12.5px] text-muted">ноябрь</span>
            </figcaption>
            <div aria-hidden className="relative mt-6 ml-12 h-[200px]">
              {GRID.map((v) => (
                <div key={v} className="absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${(v / Y_MAX) * 100}%` }}>
                  <span className="absolute -top-2 right-full mr-2 text-[11px] whitespace-nowrap text-muted">{moneyShort(v)}</span>
                </div>
              ))}
              <div className="absolute inset-0 flex items-end gap-[2px] border-b border-line-strong">
                {PAYMENTS.map((v, i) => (
                  <div key={i} className="group relative flex h-full flex-1 items-end">
                    <div className="w-full rounded-t-[4px] bg-free/80 transition-colors duration-(--duration-fast) group-hover:bg-free" style={{ height: `${(v / Y_MAX) * 100}%` }} />
                    <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-md bg-ink px-2 py-1 text-[11.5px] whitespace-nowrap text-paper shadow-float group-hover:block">
                      {i + 1} ноября · <span className="tnum">{money(v)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div aria-hidden className="mt-1.5 ml-12 flex justify-between text-[11px] text-muted tnum">
              <span>1</span><span>10</span><span>20</span><span>30</span>
            </div>
            <div className="sr-only"><table>
              <caption>Поступления по дням ноября, всего {money(TOTAL)}, больше всего {BEST_DAY} числа</caption>
              <tbody>{PAYMENTS.map((v, i) => <tr key={i}><th scope="row">{i + 1} ноября</th><td>{money(v)}</td></tr>)}</tbody>
            </table></div>
          </figure>

          <div className="reveal rounded-xl border border-line bg-surface p-5 shadow-card sm:p-6">
            <div className="flex items-baseline justify-between">
              <h3 className="text-[15px] font-semibold">Должники</h3>
              <span className="text-[12.5px] text-muted">просрочка</span>
            </div>
            <ul className="mt-3 grid gap-1.5 text-[13.5px]">
              {DEBTORS.map(([name, sum, days]) => (
                <li key={name} className="flex items-center justify-between gap-3 rounded-md bg-debt-tint/50 px-3 py-2">
                  <span className="truncate font-medium">{name}</span>
                  <span className="tnum shrink-0 text-debt">{money(sum)} · {days} дн.</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-[12px] text-faint">Пример с условными данными</p>
        </div>
      </div>
    </section>
  );
}
