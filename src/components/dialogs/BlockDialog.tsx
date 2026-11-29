"use client";

import { useState } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { conflictsFor, describeConflict } from "@/lib/domain/availability";
import { addDaysISO, isValidISO } from "@/lib/domain/dates";
import { dateDay } from "@/lib/format";
import { BLOCK_REASON } from "@/lib/status";
import { useDorm } from "@/lib/store/dorm-store";
import type { BlockReason } from "@/lib/types";
import { useRun } from "./use-run";

const REASONS: BlockReason[] = ["repair", "closed", "other"];

/** OPERA-style out-of-order: the bed is unavailable for the whole period. */
export function BlockDialog({ bedId, onClose }: { bedId: string; onClose: () => void }) {
  const { data, idx, today } = useDormData();
  const run = useRun();
  const [reason, setReason] = useState<BlockReason>("repair");
  const [from, setFrom] = useState(today);
  const [isOpenEnded, setOpenEnded] = useState(false);
  const [until, setUntil] = useState(addDaysISO(today, 7));
  const [note, setNote] = useState("");
  const b = idx.bedById.get(bedId);
  if (!b) return null;

  const end = isOpenEnded ? null : until;
  const isValid = isValidISO(from) && (end === null || (isValidISO(end) && end > from));
  // Live check of the whole period, the same rule the save runs.
  const [conflict] = isValid ? conflictsFor(data, bedId, { start: from, end }, today) : [];

  const submit = () =>
    run(() => useDorm.getState().addBlock({ bedId, from, until: end, reason, note: note || null }),
      `${BLOCK_REASON[reason]}: место закрыто ${end ? `до ${dateDay(end)}` : "без срока"}`);

  return (
    <Sheet isOpen onClose={onClose} placement="center" title="Заблокировать место"
      subtitle={`Кв. ${b.apartment.number} · комната ${b.room.index} · место ${b.bed.index}`}
      footer={<Button variant="primary" size="lg" isBlock disabled={!isValid || Boolean(conflict)} onClick={submit}>Заблокировать</Button>}>
      <div className="grid gap-4">
        <Field label="Причина">
          <Segmented look="track" label="Причина" value={reason} onChange={setReason} options={REASONS.map((r) => ({ value: r, label: BLOCK_REASON[r] }))} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="С"><Input type="date" min={today} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="Снова сдаётся с" hint={isOpenEnded ? "Без срока — снимете вручную" : undefined}>
            <Input type="date" min={from} value={until} disabled={isOpenEnded} onChange={(e) => setUntil(e.target.value)} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={isOpenEnded} onChange={(e) => setOpenEnded(e.target.checked)} className="size-4 accent-ink" />
          Без срока
        </label>
        <Field label={reason === "other" ? "Что случилось" : "Комментарий"} hint="Его увидят все в карточке места">
          <Input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder={reason === "repair" ? "Замена матраса" : ""} />
        </Field>
        {conflict && <p role="alert" className="rounded-md bg-debt-tint px-4 py-3 text-sm text-debt">{describeConflict(conflict, data)}. Сначала переселите жильца или перенесите бронь.</p>}
      </div>
    </Sheet>
  );
}
