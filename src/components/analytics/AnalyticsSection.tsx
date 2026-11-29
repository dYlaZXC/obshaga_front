"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { useMemo } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { Card } from "@/components/ui/Bits";
import { Segmented } from "@/components/ui/Segmented";
import { cn } from "@/lib/cn";
import type { AgingBucket } from "@/lib/domain/analytics";
import { countLabel, money, moneyShort, PEOPLE } from "@/lib/format";
import { useQueryState } from "@/lib/hooks/use-query-state";
import { can } from "@/lib/permissions";
import { SOURCE_LABEL } from "@/lib/status";
import { useDorm } from "@/lib/store/dorm-store";
import { buildAnalytics, type Kpi } from "./analytics-model";
import { BarList } from "./BarList";
import { ChartCard, DataTable } from "./ChartCard";
import { monthLong, pct } from "./chart-kit";
import { LineChart } from "./LineChart";
import { StackedColumns } from "./StackedColumns";

const PERIODS = ["3", "6", "12"] as const;
type Period = (typeof PERIODS)[number];

const AGING_LABEL: Record<AgingBucket, string> = { "0-30": "до 30 дней", "31-60": "31–60 дней", "60+": "больше 60 дней" };

/** Analytics across every dorm the user may see ("Объекты → Аналитика"). */
export function AnalyticsSection() {
  const { full, today, allowed } = useDormData();
  const role = useDorm((s) => s.role);
  const [period, setPeriod] = useQueryState<Period>("period", "6", PERIODS);
  const m = useMemo(() => buildAnalytics(full, allowed, today, Number(period)), [full, allowed, today, period]);
  const showMoney = can.seeFinance(role);
  const showDebt = can.seeDebt(role);
  const range = m.months.length ? `${monthLong(m.months[0])} — сегодня` : "";
  const legend = (mark: "line" | "rect") => m.occupancy.map((s) => ({ name: s.name, color: s.color, mark }));

  return (
    <section aria-label="Аналитика">

      <div className={cn("grid grid-cols-2 gap-3", showMoney ? "xl:grid-cols-4" : "xl:grid-cols-3")}>
        <StatTile label="Загрузка сегодня" value={pct(m.kpi.occupancy.now)} delta={pointsDelta(m.kpi.occupancy)} isUpGood />
        {showMoney && <StatTile label="Поступления за 30 дней" value={moneyShort(m.kpi.revenue.now)} delta={percentDelta(m.kpi.revenue)} isUpGood />}
        <StatTile label="Заселений за 30 дней" value={String(m.kpi.checkIns.now)} delta={percentDelta(m.kpi.checkIns)} isUpGood />
        {showDebt && <StatTile label="Долги сейчас" value={moneyShort(m.kpi.debt)} note={countLabel(m.kpi.debtors, PEOPLE)} />}
      </div>

      <div className="mt-6 mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segmented<Period> label="Период графиков" value={period} onChange={setPeriod}
          options={PERIODS.map((p) => ({ value: p, label: `${p} мес` }))} />
        <span className="text-xs text-muted">{range}</span>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Загрузка по месяцам" subtitle="Доля проданных койко-ночей; места на ремонте не учитываются" legend={legend("line")}
          table={<DataTable head={["Месяц", ...m.occupancy.map((s) => s.name)]} rows={m.months.map((mo, i) => [monthLong(mo), ...m.occupancy.map((s) => pct(s.values[i] ?? 0))])} />}>
          <LineChart months={m.months} series={m.occupancy} label={`Загрузка по месяцам, ${range}`} />
        </ChartCard>

        {showMoney && (
          <ChartCard title="Поступления по месяцам" subtitle="Оплаты жильцов, без возвратов и внутренних переносов" legend={legend("rect")}
            table={<DataTable head={["Месяц", ...m.revenue.map((s) => s.name)]} rows={m.months.map((mo, i) => [monthLong(mo), ...m.revenue.map((s) => money(s.values[i] ?? 0))])} />}>
            <StackedColumns months={m.months} series={m.revenue} label={`Поступления по месяцам, ${range}`} />
          </ChartCard>
        )}

        <ChartCard title="Откуда приходят жильцы" subtitle={`Заселения за период: ${m.sources.reduce((s, x) => s + x.count, 0)}`}
          table={<DataTable head={["Источник", "Заселений", "Доля"]} rows={m.sources.map((s) => [SOURCE_LABEL[s.source], s.count, pct(s.share)])} />}>
          <BarList label="Источники заселений" color="var(--color-ink-2)"
            rows={m.sources.map((s) => ({ key: s.source, name: SOURCE_LABEL[s.source], value: s.count, detail: `${s.count} · ${pct(s.share)}` }))} />
        </ChartCard>

        {showDebt && (
          <ChartCard title="Долги по сроку" subtitle="Сколько дней жилец не доплачивает"
            table={<DataTable head={["Срок", "Сумма", "Жильцов"]} rows={m.aging.map((a) => [AGING_LABEL[a.bucket], money(a.amount), a.count])} />}>
            <BarList label="Долги по сроку" color="var(--color-debt)"
              rows={m.aging.map((a) => ({ key: a.bucket, name: AGING_LABEL[a.bucket], value: a.amount, detail: `${moneyShort(a.amount)} · ${countLabel(a.count, PEOPLE)}` }))} />
          </ChartCard>
        )}
      </div>
    </section>
  );
}

type Delta = { text: string; sign: -1 | 0 | 1 };

const pointsDelta = ({ now, prev }: Kpi): Delta => {
  const d = Math.round((now - prev) * 100);
  return { text: `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d)} п.п.`, sign: Math.sign(d) as Delta["sign"] };
};

const percentDelta = ({ now, prev }: Kpi): Delta | undefined => {
  if (prev <= 0) return undefined;
  const d = Math.round(((now - prev) / prev) * 100);
  return { text: `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d)}%`, sign: Math.sign(d) as Delta["sign"] };
};

function StatTile({ label, value, delta, isUpGood, note }: { label: string; value: string; delta?: Delta; isUpGood?: boolean; note?: string }) {
  const isGood = delta && delta.sign !== 0 && (delta.sign > 0) === Boolean(isUpGood);
  const Icon = !delta || delta.sign === 0 ? Minus : delta.sign > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <Card className="px-5 py-4">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-[28px] leading-tight font-semibold">{value}</div>
      {delta ? (
        <div className="mt-1 flex flex-wrap items-center gap-x-1 text-xs">
          <span className={cn("inline-flex items-center gap-0.5 whitespace-nowrap", delta.sign === 0 ? "text-muted" : isGood ? "text-free" : "text-debt")}>
            <Icon size={14} aria-hidden />
            {delta.text}
          </span>
          <span className="text-muted">к прошлым 30 дням</span>
        </div>
      ) : (
        note && <div className="mt-1 text-xs text-muted">{note}</div>
      )}
    </Card>
  );
}
