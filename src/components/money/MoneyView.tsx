"use client";

import { cn } from "@/lib/cn";
import { Lock, Send, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/app/AppShell";
import { useDormData } from "@/components/app/DormProvider";
import { Avatar, Card, Empty, Stat } from "@/components/ui/Bits";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { cashPayments, moneySummary } from "@/lib/domain/money";
import { debtors } from "@/lib/domain/selectors";
import { countLabel, DAYS, dateDay, money, moneyShort, monthName, PEOPLE, plural } from "@/lib/format";
import { useQueryState, useResidentLink } from "@/lib/hooks/use-query-state";
import { reminderText } from "@/lib/reminders";
import { useDorm } from "@/lib/store/dorm-store";
import { toast } from "@/lib/store/toast-store";
import { useUi } from "@/lib/store/ui-store";
import type { Payment, PaymentMethod } from "@/lib/types";

type Tab = "in" | "debt" | "refund";
const TABS: Tab[] = ["in", "debt", "refund"];
const PAGE_DAYS = 7;
const DAY_PREVIEW = 5;
const METHOD: Record<PaymentMethod, string> = { kaspi: "Kaspi", cash: "Наличные", transfer: "Перевод", internal: "Перенос" };

export function MoneyView() {
  const role = useDorm((s) => s.role);
  if (role !== "owner") {
    return (
      <div>
        <PageHeader title="Деньги" />
        <Card><Empty icon={<Lock size={20} />} title="Раздел для владельца">Администратор принимает оплаты в карточке жильца, а сводка по деньгам видна только руководителю.</Empty></Card>
      </div>
    );
  }
  return <OwnerMoney />;
}

function OwnerMoney() {
  const { data, idx, today } = useDormData();
  const [tab, setTab] = useQueryState<Tab>("t", "in", TABS);
  const m = useMemo(() => moneySummary(data, today), [data, today]);
  const owing = debtors(idx);
  const payments = useMemo(() => cashPayments(data), [data]);

  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Деньги" isScoped title={`${monthName(today)[0].toUpperCase()}${monthName(today).slice(1)}`} />

      <Card className="grid gap-6 p-5 sm:grid-cols-2 md:p-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="eyebrow">Поступило в этом месяце</div>
          <div className="mt-2 text-[44px] leading-none font-semibold tracking-tight">{moneyShort(m.received)}</div>
          <div className="mt-2 text-xs text-muted">{money(m.received)}{m.refunds ? ` · возвраты ${money(m.refunds)}` : ""}</div>
        </div>
        <Stat label="Ожидаем" value={moneyShort(m.expected)} hint="до конца месяца" />
        <Stat label="Оплачено вперёд" value={moneyShort(m.advance)} hint={countLabel(m.advanceCount, PEOPLE)} />
        <Stat label="Всего не оплачено" value={moneyShort(m.debt)} tone="debt" hint={countLabel(owing.length, PEOPLE)} />
      </Card>

      <div className="mt-6 mb-3">
        <Segmented<Tab> label="Раздел" value={tab} onChange={setTab}
          options={[{ value: "in", label: "Поступления" }, { value: "debt", label: "Долги", count: owing.length }, { value: "refund", label: "Возвраты" }]} />
      </div>

      {tab === "in" && <PaymentsByDay payments={payments.filter((p) => p.kind === "payment")} />}
      {tab === "refund" && <PaymentsByDay payments={payments.filter((p) => p.kind === "refund")} empty="Возвратов не было" />}
      {tab === "debt" && <DebtList />}
    </div>
  );
}

function PaymentsByDay({ payments, empty = "Оплат пока нет" }: { payments: Payment[]; empty?: string }) {
  const [days, setDays] = useState(PAGE_DAYS);
  const groups = useMemo(() => {
    const map = new Map<string, Payment[]>();
    for (const p of payments) map.set(p.date, [...(map.get(p.date) ?? []), p]);
    return [...map.entries()];
  }, [payments]);

  if (groups.length === 0) return <Card><Empty icon={<Wallet size={20} />} title={empty} /></Card>;

  return (
    <div className="grid gap-4">
      {groups.slice(0, days).map(([date, list]) => (
        <DayCard key={date} date={date} list={list} />
      ))}
      {groups.length > days && <Button onClick={() => setDays((d) => d + PAGE_DAYS)}>Показать ещё дни</Button>}
    </div>
  );
}

function DayCard({ date, list }: { date: string; list: Payment[] }) {
  const { idx } = useDormData();
  const openResident = useResidentLink();
  const [isOpen, setOpen] = useState(false);
  const shown = isOpen ? list : list.slice(0, DAY_PREVIEW);
  return (
    <Card className="overflow-hidden">
      <header className="flex items-baseline justify-between border-b border-line bg-paper/50 px-4 py-2.5">
        <h3 className="text-sm font-semibold">{dateDay(date)} <span className="font-normal text-muted">· {list.length} {plural(list.length, ["платёж", "платежа", "платежей"])}</span></h3>
        <span className="tnum text-sm font-semibold">{money(list.reduce((s, p) => s + p.amount, 0))}</span>
      </header>
      <ul className="divide-y divide-line">
        {shown.map((p) => {
          const r = idx.residentById.get(p.residentId);
          return (
            <li key={p.id}>
              <button type="button" onClick={() => r && openResident(r.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-paper/40">
                <span className="min-w-0 flex-1 truncate">{r?.fullName ?? "—"}<span className="text-muted"> · {METHOD[p.method]}{p.note ? ` · ${p.note}` : ""}</span></span>
                <span className={cn("tnum font-medium", p.kind === "refund" && "text-debt")}>{p.kind === "refund" ? "−" : "+"}{money(p.amount)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {list.length > DAY_PREVIEW && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="w-full border-t border-line py-2.5 text-[13px] font-medium text-ink-2 hover:bg-paper/50">
          {isOpen ? "Свернуть" : `Показать все ${list.length}`}
        </button>
      )}
    </Card>
  );
}

function DebtList() {
  const { idx } = useDormData();
  const openResident = useResidentLink();
  const open = useUi((s) => s.open);
  const owing = debtors(idx);
  const remindAll = async () => {
    const res = await useDorm.getState().sendMessages(owing.map((r) => ({ residentId: r.resident.id, text: reminderText(r) })));
    toast(res.ok ? `Напоминания ушли: ${countLabel(owing.length, PEOPLE)}` : res.error, res.ok ? "ok" : "error");
  };

  if (owing.length === 0) return <Card><Empty title="Долгов нет" /></Card>;
  return (
    <Card className="overflow-hidden">
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <span className="text-sm text-muted">Всего <b className="tnum text-debt">{money(owing.reduce((s, r) => s + r.totalDebt, 0))}</b></span>
        <Button size="sm" icon={<Send size={14} />} onClick={remindAll}>Напомнить всем в WhatsApp</Button>
      </header>
      <ul className="divide-y divide-line">
        {owing.map((r) => (
          <li key={r.stay.id} className="flex items-center gap-3 px-4 py-3">
            <button type="button" onClick={() => openResident(r.resident.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <Avatar name={r.resident.fullName} size={36} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium hover:underline">{r.resident.fullName}</span>
                <span className="block text-xs text-muted">{r.place.building.short} · кв. {r.place.apartment.number} · {countLabel(r.account.overdueDays, DAYS)} просрочки</span>
              </span>
            </button>
            <span className="tnum text-sm font-semibold text-debt">{money(r.totalDebt)}</span>
            <Button size="sm" variant="primary" onClick={() => open({ kind: "pay", stayId: r.stay.id })}>Принять</Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
