"use client";

import { cn } from "@/lib/cn";
import { useState } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { acceptPayment } from "@/lib/domain/actions";
import { computeAccount } from "@/lib/domain/billing";
import { addMonthsISO, isValidISO, minISO } from "@/lib/domain/dates";
import { conflictsFor, describeConflict } from "@/lib/domain/availability";
import type { BedView } from "@/lib/domain/selectors";
import { dateLong, money, shortName } from "@/lib/format";
import { useDorm } from "@/lib/store/dorm-store";
import type { DormData, PaymentMethod, Stay } from "@/lib/types";
import { BedPicker } from "./BedPicker";
import { useRun } from "./use-run";

type DialogProps = { stayId: string; onClose: () => void };

export const METHOD_OPTIONS: { value: Exclude<PaymentMethod, "internal">; label: string }[] = [
  { value: "kaspi", label: "Kaspi" },
  { value: "cash", label: "Наличные" },
  { value: "transfer", label: "Перевод" },
];

function useStay(stayId: string) {
  const { data, idx, today } = useDormData();
  const stay = data.stays.find((s) => s.id === stayId) as Stay;
  const resident = idx.residentById.get(stay.residentId);
  const row = idx.rowByResident.get(stay.residentId);
  return { data, idx, today, stay, resident, row, account: computeAccount(stay, data.payments, today) };
}

// ── accept payment ──────────────────────────────────────────────────────

/** Runs the real domain action on a copy, so the preview follows the same allocation rules. */
function previewPayment(data: DormData, stay: Stay, amount: number, method: PaymentMethod, today: string) {
  let n = 0;
  const next = amount > 0
    ? acceptPayment(data, { stayId: stay.id, amount, method, note: null }, { today, now: today, id: () => `preview-${++n}`, actor: "preview" })
    : data;
  const own = next.stays.filter((s) => s.residentId === stay.residentId);
  return {
    paidUntil: computeAccount(stay, next.payments, today).paidUntil,
    totalDebt: own.reduce((sum, s) => sum + computeAccount(s, next.payments, today).debt, 0),
  };
}

type Preset = "debt" | "month" | "three" | "custom";

export function PaymentDialog({ stayId, onClose }: DialogProps) {
  const { stay, resident, row, data, today } = useStay(stayId);
  const run = useRun();
  const debt = row?.totalDebt ?? 0;
  const [preset, setPreset] = useState<Preset>(debt > 0 ? "debt" : "month");
  const [custom, setCustom] = useState("");
  const [method, setMethod] = useState<Exclude<PaymentMethod, "internal">>("kaspi");

  const amounts: Record<Exclude<Preset, "custom">, number> = { debt, month: stay.monthlyPrice, three: stay.monthlyPrice * 3 };
  const amount = preset === "custom" ? Number(custom.replace(/\D/g, "")) : amounts[preset];
  const after = previewPayment(data, stay, amount, method, today);

  const presets = [
    ...(debt > 0 ? [{ value: "debt" as const, label: "Весь долг", sum: debt }] : []),
    { value: "month" as const, label: "Месяц", sum: stay.monthlyPrice },
    { value: "three" as const, label: "3 месяца", sum: stay.monthlyPrice * 3 },
  ];

  return (
    <Sheet
      isOpen
      onClose={onClose}
      placement="center"
      title="Принять оплату"
      subtitle={resident ? `${resident.fullName} · ${money(stay.monthlyPrice)}/мес` : null}
      footer={
        <Button variant="primary" size="lg" isBlock disabled={!amount}
          onClick={() => run(() => useDorm.getState().acceptPayment({ stayId, amount, method, note: null }), `Оплата ${money(amount)} принята`)}>
          Принять {amount ? money(amount) : ""}
        </Button>
      }
    >
      <div className="grid gap-5">
        <div className="grid gap-2">
          {presets.map((p) => (
            <button key={p.value} type="button" onClick={() => setPreset(p.value)}
              className={cn("flex h-12 items-center justify-between rounded-md border px-4 text-left transition-colors", preset === p.value ? "border-ink bg-ink text-paper" : "border-line bg-white hover:border-line-strong")}>
              <span className="text-sm font-medium">{p.label}</span>
              <span className={cn("tnum text-sm", p.value === "debt" && preset !== p.value && "text-debt")}>{money(p.sum)}</span>
            </button>
          ))}
          <div className={cn("flex h-12 items-center gap-3 rounded-md border px-4 transition-colors", preset === "custom" ? "border-ink bg-white" : "border-line bg-white")}>
            <span className="text-sm font-medium">Другая сумма</span>
            <input inputMode="numeric" aria-label="Другая сумма" placeholder="0" value={custom}
              onFocus={() => setPreset("custom")}
              onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").slice(0, 8))}
              className="tnum min-w-0 flex-1 bg-transparent text-right text-sm outline-none" />
            <span className="text-sm text-muted">₸</span>
          </div>
        </div>
        <Field label="Способ">
          <Segmented look="track" label="Способ оплаты" value={method} onChange={setMethod} options={METHOD_OPTIONS} />
        </Field>
        {amount > 0 && (
          <p className="rounded-md bg-free-tint px-4 py-3 text-sm text-free">
            Будет оплачено до <b>{dateLong(after.paidUntil)}</b>
            {after.totalDebt > 0 ? <>, останется долг {money(after.totalDebt)}</> : null}
          </p>
        )}
      </div>
    </Sheet>
  );
}

// ── extend stay ─────────────────────────────────────────────────────────

export function ExtendDialog({ stayId, onClose }: DialogProps) {
  const { stay, account, today, data } = useStay(stayId);
  const run = useRun();
  const base = stay.checkOut && stay.checkOut > today ? stay.checkOut : account.paidUntil > today ? account.paidUntil : today;
  const [months, setMonths] = useState<string>("3");
  const [custom, setCustom] = useState(addMonthsISO(base, 1));
  const target = months === "open" ? null : months === "custom" ? custom : addMonthsISO(base, Number(months));
  const isValid = target === null || (isValidISO(target) && target > stay.checkIn);
  // The new period must not run into the next booking or a block on this bed.
  const [conflict] = isValid ? conflictsFor(data, stay.bedId, { start: stay.checkIn, end: target }, today, { stayId }) : [];

  return (
    <Sheet isOpen onClose={onClose} placement="center" title="Продлить проживание"
      subtitle={`Сейчас: ${stay.checkOut ? `до ${dateLong(stay.checkOut)}` : "без срока"}`}
      footer={
        <Button variant="primary" size="lg" isBlock disabled={!isValid || Boolean(conflict)}
          onClick={() => run(() => useDorm.getState().extendStay({ stayId, checkOut: target }), target ? `Продлили до ${dateLong(target)}` : "Проживание без срока")}>
          {target ? `Продлить до ${dateLong(target)}` : "Сделать без срока"}
        </Button>
      }>
      <div className="grid gap-4">
        <Segmented look="track" label="Срок" value={months} onChange={setMonths}
          options={[{ value: "1", label: "+1 мес" }, { value: "3", label: "+3 мес" }, { value: "6", label: "+6 мес" }, { value: "open", label: "Без срока" }, { value: "custom", label: "Дата" }]} />
        {months === "custom" && (
          <Field label="Дата выезда"><Input type="date" min={stay.checkIn} value={custom} onChange={(e) => setCustom(e.target.value)} /></Field>
        )}
        {conflict ? (
          <p role="alert" className="rounded-md bg-debt-tint px-4 py-3 text-sm text-debt">{describeConflict(conflict, data)}. Выберите срок короче или переселите жильца.</p>
        ) : (
          <p className="text-sm text-muted">Цена остаётся {money(stay.monthlyPrice)} в месяц. Оплата — в день заезда, как обычно.</p>
        )}
      </div>
    </Sheet>
  );
}

// ── move to another bed ────────────────────────────────────────────────

export function MoveDialog({ stayId, onClose }: DialogProps) {
  const { stay, resident, account, today } = useStay(stayId);
  const run = useRun();
  const [target, setTarget] = useState<BedView | null>(null);
  if (!resident) return null;

  return (
    <Sheet isOpen onClose={onClose} title={`Переселить ${shortName(resident.fullName)}`}
      subtitle={account.advance > 0 ? `Аванс ${money(account.advance)} перейдёт на новое место` : "Выберите свободное место"}
      footer={
        <Button variant="primary" size="lg" isBlock disabled={!target}
          onClick={() => target && run(() => useDorm.getState().moveResident({ stayId, toBedId: target.bed.id }), `Переселили в кв. ${target.apartment.number}`)}>
          {target ? `Переселить в кв. ${target.apartment.number} · ${money(target.room.price)}/мес` : "Выберите место"}
        </Button>
      }>
      {/* The resident keeps their planned check-out, so the new bed must be free for all of it. */}
      <BedPicker value={target?.bed.id ?? null} onChange={setTarget} gender={resident.gender} excludeBedId={stay.bedId}
        period={{ start: today, end: stay.checkOut && stay.checkOut > today ? stay.checkOut : null }} />
    </Sheet>
  );
}

// ── evict ───────────────────────────────────────────────────────────────

export function EvictDialog({ stayId, onClose }: DialogProps) {
  const { resident, row, stay, data, today } = useStay(stayId);
  const run = useRun();
  const [refund, setRefund] = useState(true);
  const [method, setMethod] = useState<Exclude<PaymentMethod, "internal">>("kaspi");
  // Same rule as the evict action: a month starting today is not charged.
  const final = computeAccount({ ...stay, endedAt: today, checkOut: minISO(stay.checkOut, today) }, data.payments, today);
  const debt = (row?.totalDebt ?? 0) - (row?.account.debt ?? 0) + final.debt;
  const advance = final.advance;

  return (
    <Sheet isOpen onClose={onClose} placement="center" title="Выселить сегодня" subtitle={resident?.fullName}
      footer={
        <Button variant="danger" size="lg" isBlock
          onClick={() => run(() => useDorm.getState().evict({ stayId, refundAdvance: refund, method }), refund && advance > 0 ? `Выселили, возврат ${money(advance)}` : "Выселили, место свободно")}>
          Выселить
        </Button>
      }>
      <div className="grid gap-4 text-sm">
        {debt > 0 && <p className="rounded-md bg-debt-tint px-4 py-3 text-debt">Есть долг {money(debt)}. Он останется в истории жильца.</p>}
        {advance > 0 ? (
          <>
            <label className="flex items-center gap-3 rounded-md border border-line bg-white px-4 py-3">
              <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} className="size-4 accent-ink" />
              <span className="flex-1">Вернуть аванс</span>
              <span className="tnum font-medium">{money(advance)}</span>
            </label>
            {refund && <Segmented look="track" label="Способ возврата" value={method} onChange={setMethod} options={METHOD_OPTIONS} />}
          </>
        ) : (
          debt === 0 && <p className="text-muted">Долгов и авансов нет. Место сразу станет свободным.</p>
        )}
      </div>
    </Sheet>
  );
}
