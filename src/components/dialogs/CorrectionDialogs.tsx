"use client";

import { useState, type FormEvent } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { VOID_REASON_MIN } from "@/lib/domain/corrections";
import { dateLong, money } from "@/lib/format";
import { useDorm } from "@/lib/store/dorm-store";
import type { Gender } from "@/lib/types";
import { useRun } from "./use-run";

const METHOD: Record<string, string> = { kaspi: "Kaspi", cash: "наличными", transfer: "переводом", internal: "переносом" };

/** «Изменить»: a resident's name, phone, IIN and gender. */
export function EditResidentDialog({ residentId, onClose }: { residentId: string; onClose: () => void }) {
  const { idx } = useDormData();
  const resident = idx.residentById.get(residentId);
  const run = useRun();
  const [fullName, setFullName] = useState(resident?.fullName ?? "");
  const [phone, setPhone] = useState(resident?.phone ?? "");
  const [iin, setIin] = useState(resident?.iin ?? "");
  const [gender, setGender] = useState<Gender>(resident?.gender ?? "m");
  if (!resident) return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(() => useDorm.getState().updateResident({ residentId, fullName, phone, iin: iin || null, gender }), "Данные жильца сохранены");
  };

  return (
    <Sheet isOpen onClose={onClose} placement="center" title="Данные жильца" subtitle={resident.fullName}
      footer={<Button type="submit" form="edit-resident" variant="primary" size="lg" isBlock>Сохранить</Button>}>
      <form id="edit-resident" onSubmit={submit} noValidate className="grid gap-3">
        <Field label="Имя и фамилия">
          <Input autoComplete="off" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} autoFocus />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Телефон (WhatsApp)">
            <Input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} />
          </Field>
          <Field label="ИИН" hint="12 цифр, можно оставить пустым">
            <Input inputMode="numeric" className="tnum" value={iin} onChange={(e) => setIin(e.target.value.replace(/\D/g, "").slice(0, 12))} />
          </Field>
        </div>
        <Segmented look="track" label="Пол" value={gender} onChange={setGender}
          options={[{ value: "m", label: "Мужской" }, { value: "f", label: "Женский" }]} />
      </form>
    </Sheet>
  );
}

/** «Отменить оплату»: entered by mistake. Kept in the history, left out of every sum. */
export function VoidPaymentDialog({ paymentId, onClose }: { paymentId: string; onClose: () => void }) {
  const { data, idx } = useDormData();
  const payment = data.payments.find((p) => p.id === paymentId);
  const run = useRun();
  const [reason, setReason] = useState("");
  if (!payment) return null;
  const resident = idx.residentById.get(payment.residentId);
  const isReady = reason.trim().length >= VOID_REASON_MIN;
  const what = `${payment.kind === "refund" ? "Возврат" : "Оплата"} ${money(payment.amount)} ${METHOD[payment.method]} от ${dateLong(payment.date)}`;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!isReady) return;
    void run(() => useDorm.getState().voidPayment({ paymentId, reason }), `Отменено: ${payment.kind === "refund" ? "возврат" : "оплата"} ${money(payment.amount)}`);
  };

  return (
    <Sheet isOpen onClose={onClose} placement="center" title="Отменить оплату" subtitle={resident?.fullName}
      footer={<Button type="submit" form="void-payment" variant="danger" size="lg" isBlock disabled={!isReady}>Отменить {payment.kind === "refund" ? "возврат" : "оплату"}</Button>}>
      <form id="void-payment" onSubmit={submit} noValidate className="grid gap-4 text-sm">
        <p className="rounded-md border border-line bg-white px-4 py-3 font-medium">{what}</p>
        <p className="text-muted">Запись останется в истории жильца зачёркнутой, с причиной и тем, кто отменил. Долг и отчёты пересчитаются без неё.</p>
        <Field label="Причина" hint="Например: ошиблись суммой, внесли дважды">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} autoFocus />
        </Field>
      </form>
    </Sheet>
  );
}
