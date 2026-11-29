"use client";

import { cn } from "@/lib/cn";
import { TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { Card, Stat } from "@/components/ui/Bits";
import { moneySummary } from "@/lib/domain/money";
import { countLabel, money, moneyShort, monthName, PEOPLE } from "@/lib/format";
import { DailyBars } from "./DailyBars";

export function MoneyPanel() {
  const { data, today } = useDormData();
  const m = useMemo(() => moneySummary(data, today), [data, today]);
  const delta = m.receivedPrev ? Math.round(((m.received - m.receivedPrev) / m.receivedPrev) * 100) : null;
  const isUp = (delta ?? 0) >= 0;

  return (
    <Card className="p-5 md:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="eyebrow">Поступило за {monthName(today)}</h2>
          <p className="mt-2 text-[40px] leading-none font-semibold tracking-tight md:text-[48px]">{moneyShort(m.received)}</p>
          {delta !== null && (
            <p className={cn("mt-2 inline-flex items-center gap-1 text-[13px] font-medium", isUp ? "text-free" : "text-debt")}>
              {isUp ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
              {isUp ? "+" : ""}{delta}% <span className="font-normal text-muted">к тем же дням прошлого месяца</span>
            </p>
          )}
        </div>
        <Link href="/money" className="text-sm font-medium whitespace-nowrap text-ink-2 underline-offset-4 hover:underline">Деньги →</Link>
      </div>

      <div className="mt-7">
        <DailyBars series={m.daily} today={today} />
      </div>

      <div className="mt-6 grid grid-cols-3 gap-4 border-t border-line pt-5">
        <Stat label="Ожидаем" value={moneyShort(m.expected)} hint="до конца месяца" />
        <Stat label="Авансы" value={moneyShort(m.advance)} hint={countLabel(m.advanceCount, PEOPLE)} />
        <Stat label="Долги" value={moneyShort(m.debt)} tone="debt" hint={<Link href="/money?t=debt" className="underline-offset-2 hover:underline">кто не оплатил</Link>} />
      </div>
      <p className="sr-only">Всего поступило {money(m.received)}</p>
    </Card>
  );
}
