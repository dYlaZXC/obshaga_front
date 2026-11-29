"use client";

import { AlertTriangle, CalendarPlus, Construction, Sparkles, UserPlus } from "lucide-react";
import type { ReactNode } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/cn";
import { can } from "@/lib/permissions";
import { addDaysISO } from "@/lib/domain/dates";
import { coversDay } from "@/lib/domain/occupancy";
import type { BedView } from "@/lib/domain/selectors";
import { countLabel, DAYS, dateDay, dateShort, money, relativeDay, timeOf } from "@/lib/format";
import { useQueryPatch } from "@/lib/hooks/use-query-state";
import { BLOCK_REASON, CAPACITY_LABEL, FLAGS, SOURCE_LABEL, STATUS } from "@/lib/status";
import { useDorm, type Result } from "@/lib/store/dorm-store";
import { toast } from "@/lib/store/toast-store";
import { useUi } from "@/lib/store/ui-store";

const end = (until: string | null) => (until ? `по ${dateDay(addDaysISO(until, -1))}` : "без срока");

/** Status line in words, e.g. "Проживает · выезд сегодня · долг 15 000 ₸". */
function statusChips(b: BedView, today: string): { text: string; tone: string }[] {
  const chips: { text: string; tone: string }[] = [];
  if (b.stay) chips.push({ text: "Проживает", tone: STATUS.busy.badge });
  else chips.push({ text: STATUS[b.status].label, tone: STATUS[b.status].badge });
  if (b.stay?.checkOut) {
    const when = b.stay.checkOut < today ? "выезд просрочен" : `выезд ${relativeDay(b.stay.checkOut, today)}`;
    if (b.status === "leaving") chips.push({ text: when, tone: STATUS.leaving.badge });
  }
  if (b.isArrivalToday) chips.push({ text: "заезд сегодня", tone: STATUS.booked.badge });
  if (b.hasDebt && b.account) chips.push({ text: `долг ${money(b.account.debt)}`, tone: FLAGS.debt.badge });
  if (b.isDirty) chips.push({ text: "нужна уборка", tone: FLAGS.dirty.badge });
  return chips;
}

function Basis({ title, source, children, action }: { title: string; source: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-md border border-line bg-white px-4 py-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-semibold">{title}</h3>
          <div className="mt-1 text-sm text-ink-2">{children}</div>
          <p className="mt-1.5 text-[11.5px] text-muted">Откуда: {source}</p>
        </div>
        {action && <div className="flex shrink-0 flex-col items-end gap-1.5">{action}</div>}
      </div>
    </section>
  );
}

export function BedSheet({ bedId, onClose }: { bedId: string; onClose: () => void }) {
  const { idx, data, today } = useDormData();
  const role = useDorm((s) => s.role);
  // One navigation for "close bed card + open resident": two setters would race on the old URL.
  const patch = useQueryPatch();
  const open = useUi((s) => s.open);
  const b = idx.bedById.get(bedId);
  if (!b) return null;

  const run = async (pending: Promise<Result>, ok: string) => {
    const res = await pending;
    toast(res.ok ? ok : res.error, res.ok ? "ok" : "error");
  };
  const store = useDorm.getState();
  const blocks = data.blocks.filter((x) => x.bedId === bedId && (x.until === null || x.until > today)).sort((x, y) => x.from.localeCompare(y.from));
  const isBlockedNow = blocks.some((x) => coversDay(x, today));
  const resident = b.resident;
  const canCheckInNow = !b.stay && !isBlockedNow && (!b.booking || b.booking.from > today);

  return (
    <Sheet isOpen onClose={onClose} width="560px"
      title={`Кв. ${b.apartment.number} · комната ${b.room.index} · место ${b.bed.index}`}
      subtitle={`${b.building.name} · ${b.apartment.floor} этаж · подъезд ${b.apartment.entrance} · ${b.apartment.gender === "f" ? "женская" : "мужская"} · ${CAPACITY_LABEL[b.room.capacity]} · ${money(b.room.price)}/мес`}
      footer={
        <div className="grid grid-cols-3 gap-2">
          <Button variant="primary" icon={<CalendarPlus size={15} />} onClick={() => open({ kind: "checkin", bedId, mode: "book" })}>Бронь</Button>
          <Button variant="success" icon={<UserPlus size={15} />} disabled={!canCheckInNow} onClick={() => open({ kind: "checkin", bedId, mode: "checkin" })}>Заселить</Button>
          <Button icon={<Construction size={15} />} onClick={() => open({ kind: "block", bedId })}>Блокировка</Button>
        </div>
      }>
      <div className="grid gap-3">
        <p className="flex flex-wrap gap-1.5" aria-label="Статус места">
          {statusChips(b, today).map((c) => (
            <span key={c.text} className={cn("inline-flex h-7 items-center rounded-full px-3 text-[13px] font-medium", c.tone)}>{c.text}</span>
          ))}
        </p>

        {b.isDirty && b.isArrivalToday && (
          <p role="alert" className="flex items-center gap-2 rounded-md bg-dirty-tint px-4 py-3 text-sm font-medium text-dirty">
            <AlertTriangle size={16} /> Сегодня заезд, а место не убрано — сначала уборка.
          </p>
        )}

        <h3 className="eyebrow mt-2">Основание</h3>

        {b.stay && resident && (
          <Basis title="Проживание" source={STATUS.busy.source}
            action={<Button size="sm" onClick={() => patch({ bed: null, r: resident.id })}>Карточка жильца</Button>}>
            <b>{resident.fullName}</b> · с {dateShort(b.stay.checkIn)} {b.stay.checkOut ? `· выезд ${dateDay(b.stay.checkOut)}` : "· без срока"}
            <br />
            <span className="text-[12.5px] text-muted">Источник: {SOURCE_LABEL[b.stay.source]} · внёс: {b.stay.createdBy}</span>
          </Basis>
        )}

        {b.hasDebt && b.account && b.stay && can.seeDebt(role) && (
          <Basis title={`Долг ${money(b.account.debt)}`} source={FLAGS.debt.source}
            action={<Button size="sm" variant="primary" onClick={() => open({ kind: "pay", stayId: b.stay!.id })}>Принять оплату</Button>}>
            Оплачено до {dateDay(b.account.paidUntil)} · {countLabel(b.account.overdueDays, DAYS)} просрочки
          </Basis>
        )}

        {b.bookings.map((k) => (
          <Basis key={k.id} title={`Бронь · ${k.fullName}`} source="Запись брони: даты, источник и кто внёс"
            action={
              <>
                {k.from <= today && !b.stay && (
                  <Button size="sm" variant="primary" onClick={() => open({ kind: "checkin", bedId, mode: "checkin" })}>Заселить</Button>
                )}
                <Button size="sm" variant="ghost" className="text-debt" onClick={() => run(store.cancelBooking(k.id), "Бронь отменена")}>Отменить</Button>
              </>
            }>
            С {dateDay(k.from)} {end(k.until)} · {money(k.monthlyPrice)}/мес · {k.phone}
            <br />
            <span className="text-[12.5px] text-muted">Источник: {SOURCE_LABEL[k.source]} · внёс: {k.createdBy}, {dateShort(k.createdAt)}</span>
          </Basis>
        ))}

        {blocks.map((x) => (
          <Basis key={x.id} title={`${BLOCK_REASON[x.reason]} ${x.until ? `до ${dateDay(x.until)}` : "без срока"}`} source={STATUS.blocked.source}
            action={<Button size="sm" onClick={() => run(store.endBlock(x.id), x.from > today ? "Блокировка удалена" : "Блокировка снята")}>{x.from > today ? "Удалить" : "Снять"}</Button>}>
            {x.note ?? "Без комментария"} · с {dateDay(x.from)}{x.until ? ` · снова сдаётся с ${dateDay(x.until)}` : ""}
            <br />
            <span className="text-[12.5px] text-muted">Поставил: {x.createdBy}, {dateShort(x.createdAt)}</span>
          </Basis>
        ))}

        <Basis title={b.cleaning ? "Нужна уборка" : "Убрано"} source={FLAGS.dirty.source}
          action={
            <Button size="sm" icon={<Sparkles size={14} />}
              onClick={() => run(store.setCleaning({ bedId, isDirty: !b.cleaning }), b.cleaning ? "Отмечено: убрано" : "Отмечено: нужна уборка")}>
              {b.cleaning ? "Убрано" : "Нужна уборка"}
            </Button>
          }>
          {b.cleaning ? `С ${dateShort(b.cleaning.since.slice(0, 10))}, ${timeOf(b.cleaning.since)} · ${b.cleaning.by}` : "Место готово к заезду"}
        </Basis>

        {!b.stay && b.bookings.length === 0 && blocks.length === 0 && (
          <p className="text-sm text-muted">Проживаний, броней и блокировок впереди нет — место свободно на любой срок.</p>
        )}
      </div>
    </Sheet>
  );
}
