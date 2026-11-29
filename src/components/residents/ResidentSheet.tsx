"use client";

import { cn } from "@/lib/cn";
import { ArrowRightLeft, CalendarClock, LogOut, MessageCircle, Pencil, Phone, Undo2, Wallet } from "lucide-react";
import Link from "next/link";
import { useDormData } from "@/components/app/DormProvider";
import { Avatar, StatusBadge } from "@/components/ui/Bits";
import { Button, IconButton } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { paymentSchedule, type PeriodStatus } from "@/lib/domain/billing";
import { canVoid } from "@/lib/domain/corrections";
import { useDorm } from "@/lib/store/dorm-store";
import { phoneDigits } from "@/lib/domain/phone";
import { countLabel, DAYS, dateDay, dateLong, dateShort, money, monthName, relativeDay } from "@/lib/format";
import { useUi } from "@/lib/store/ui-store";
import { SOURCE_LABEL } from "@/lib/status";
import type { PaymentMethod } from "@/lib/types";

const METHOD_LABEL: Record<PaymentMethod, string> = { kaspi: "Kaspi", cash: "Наличные", transfer: "Перевод", internal: "Перенос" };
const PERIOD_STYLE: Record<PeriodStatus, string> = {
  paid: "bg-free-tint text-free border-transparent",
  partial: "bg-leaving-tint text-leaving-ink border-transparent",
  due: "bg-debt-tint text-debt border-transparent",
  upcoming: "bg-white text-muted border-dashed border-line-strong",
};
const PERIOD_LABEL: Record<PeriodStatus, string> = { paid: "оплачено", partial: "частично", due: "долг", upcoming: "впереди" };
const SCHEDULE_TAIL = 8;

export function ResidentSheet({ residentId, onClose }: { residentId: string; onClose: () => void }) {
  const { data, idx, today, voided } = useDormData();
  const open = useUi((s) => s.open);
  const isOwner = useDorm((s) => s.role === "owner");
  const row = idx.rowByResident.get(residentId);
  const resident = idx.residentById.get(residentId);
  if (!resident) return null;

  const stays = data.stays.filter((s) => s.residentId === residentId);
  const stayIds = new Set(stays.map((s) => s.id));
  const payments = data.payments.filter((p) => stayIds.has(p.stayId)).sort((a, b) => b.date.localeCompare(a.date));
  const cancelled = voided.filter((p) => stayIds.has(p.stayId));
  const p = row?.place;

  return (
    <Sheet isOpen onClose={onClose} width="560px"
      title={
        <span className="flex items-center gap-3">
          <Avatar name={resident.fullName} size={44} />
          <span className="min-w-0">
            <span className="block truncate">{resident.fullName}</span>
            <span className="mt-0.5 block font-sans text-sm font-normal tracking-normal text-muted">
              {p ? `${p.building.short} · кв. ${p.apartment.number} · комн. ${p.room.index} · место ${p.bed.index}` : "Не проживает"}
            </span>
          </span>
        </span>
      }>
      <div className="grid gap-6">
        <div className="flex flex-wrap items-center gap-2">
          {p ? <StatusBadge status={p.status} /> : <StatusBadge status="free">Выехал</StatusBadge>}
          <a href={`tel:+${phoneDigits(resident.phone)}`} className="inline-flex h-6 items-center gap-1.5 rounded-full bg-paper-2 px-2.5 text-xs font-medium hover:bg-line">
            <Phone size={12} /> {resident.phone}
          </a>
          <Link href={`/chats?c=${resident.id}`} onClick={onClose} className="inline-flex h-6 items-center gap-1.5 rounded-full bg-paper-2 px-2.5 text-xs font-medium hover:bg-line">
            <MessageCircle size={12} /> Чат
          </Link>
          {!resident.iin && <span className="text-xs text-leaving-ink">ИИН не указан</span>}
          <Button size="sm" variant="ghost" className="ml-auto" icon={<Pencil size={13} />} onClick={() => open({ kind: "editResident", residentId })}>Изменить</Button>
        </div>

        {row && (
          <>
            <div className="grid grid-cols-3 overflow-hidden rounded-md border border-line bg-white">
              <Tile label="Оплачено до" value={dateShort(row.account.paidUntil)} hint={relativeDay(row.account.paidUntil, today)} />
              <Tile label={row.totalDebt > 0 ? "Долг" : row.account.advance > 0 ? "Аванс" : "Баланс"}
                value={money(row.totalDebt || row.account.advance)}
                tone={row.totalDebt > 0 ? "debt" : row.account.advance > 0 ? "free" : undefined}
                hint={row.totalDebt > 0 ? `${countLabel(row.account.overdueDays, DAYS)} просрочки` : row.account.advance > 0 ? "оплачено вперёд" : "без долга"} />
              <Tile label="В месяц" value={money(row.stay.monthlyPrice)} hint={row.stay.checkOut ? `выезд ${dateDay(row.stay.checkOut)}` : "без срока"} />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Button variant="primary" icon={<Wallet size={16} />} onClick={() => open({ kind: "pay", stayId: row.stay.id })} className="col-span-2 sm:col-span-1">Оплата</Button>
              <Button icon={<CalendarClock size={16} />} onClick={() => open({ kind: "extend", stayId: row.stay.id })}>Продлить</Button>
              <Button icon={<ArrowRightLeft size={16} />} onClick={() => open({ kind: "move", stayId: row.stay.id })}>Переселить</Button>
              <Button variant="ghost" className="col-span-2 text-debt hover:bg-debt-tint sm:col-span-1" icon={<LogOut size={16} />} onClick={() => open({ kind: "evict", stayId: row.stay.id })}>Выселить</Button>
            </div>

            <section>
              <h3 className="eyebrow mb-3">График платежей</h3>
              <ol className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                {paymentSchedule(row.stay, data.payments, today).slice(-SCHEDULE_TAIL).map((per) => (
                  <li key={per.start} title={`${dateLong(per.start)} — ${PERIOD_LABEL[per.status]}`}
                    className={cn("rounded-sm border px-1.5 py-2 text-center", PERIOD_STYLE[per.status])}>
                    <div className="text-[11px] font-semibold capitalize">{monthName(per.start).slice(0, 3)}</div>
                    <div className="text-[10px] opacity-80">{PERIOD_LABEL[per.status]}</div>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}

        <section>
          <h3 className="eyebrow mb-3">Проживание</h3>
          <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[140px_1fr]">
            {stays.map((s) => {
              const bed = idx.bedById.get(s.bedId);
              return (
                <div key={s.id} className="contents">
                  <dt className="text-muted">{dateShort(s.checkIn)} — {s.endedAt ? dateShort(s.endedAt) : "сейчас"}</dt>
                  <dd>
                    {bed ? `${bed.building.short}, кв. ${bed.apartment.number}, место ${bed.bed.index}` : "—"} · {money(s.monthlyPrice)}
                    <span className="block text-xs text-muted">Источник: {SOURCE_LABEL[s.source]} · внёс: {s.createdBy}</span>
                  </dd>
                </div>
              );
            })}
            <dt className="text-muted">ИИН</dt>
            <dd className="tnum">{resident.iin ?? "—"}</dd>
          </dl>
        </section>

        <section>
          <h3 className="eyebrow mb-3">Оплаты · {payments.length}</h3>
          {payments.length === 0 ? (
            <p className="text-sm text-muted">Оплат пока нет</p>
          ) : (
            <ul className="divide-y divide-line rounded-md border border-line bg-white">
              {payments.map((pay) => (
                <li key={pay.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="tnum w-16 shrink-0 text-muted">{dateShort(pay.date)}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {pay.kind === "refund" ? "Возврат" : "Оплата"} · {METHOD_LABEL[pay.method]}
                    {pay.note ? <span className="text-muted"> · {pay.note}</span> : null}
                  </span>
                  <span className={cn("tnum font-medium", pay.kind === "refund" ? "text-debt" : "text-ink")}>
                    {pay.kind === "refund" ? "−" : "+"}{money(pay.amount)}
                  </span>
                  {canVoid(pay, isOwner, today) ? (
                    <IconButton label={`Отменить: ${pay.kind === "refund" ? "возврат" : "оплата"} ${money(pay.amount)} от ${dateShort(pay.date)}`}
                      onClick={() => open({ kind: "voidPayment", paymentId: pay.id })} className="-mr-2 size-8 shrink-0 text-muted hover:text-debt">
                      <Undo2 size={14} />
                    </IconButton>
                  ) : <span className="-mr-2 size-8 shrink-0" aria-hidden />}
                </li>
              ))}
            </ul>
          )}
          {cancelled.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-muted">Отменённые · {cancelled.length}</summary>
              <ul className="mt-2 grid gap-2">
                {cancelled.map((pay) => (
                  <li key={pay.id} className="rounded-md bg-paper-2/60 px-4 py-2.5">
                    <span className="tnum text-muted line-through">{dateShort(pay.date)} · {pay.kind === "refund" ? "Возврат" : "Оплата"} · {METHOD_LABEL[pay.method]} · {money(pay.amount)}</span>
                    <span className="mt-0.5 block text-xs text-muted">Отменил{pay.voidedBy ? ` ${pay.voidedBy}` : "и"}{pay.voidedAt ? ` ${dateShort(pay.voidedAt)}` : ""}: {pay.voidReason}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>
    </Sheet>
  );
}

function Tile({ label, value, hint, tone }: { label: string; value: string; hint: string; tone?: "debt" | "free" }) {
  return (
    <div className="border-r border-line px-3 py-3 last:border-r-0">
      <div className="text-[11px] text-muted">{label}</div>
      <div className={cn("display tnum mt-1 text-[15px] font-medium sm:text-base", tone === "debt" && "text-debt", tone === "free" && "text-free")}>{value}</div>
      <div className="mt-0.5 truncate text-[11px] text-muted">{hint}</div>
    </div>
  );
}
