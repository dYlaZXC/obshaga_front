"use client";

import { cn } from "@/lib/cn";
import { BellRing, DoorOpen, KeyRound, Send } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { Avatar, Card, Empty } from "@/components/ui/Bits";
import { Button } from "@/components/ui/Button";
import { arrivalsSoon, debtors, leavingSoon } from "@/lib/domain/selectors";
import { countLabel, DAYS, money, relativeDay } from "@/lib/format";
import { useResidentLink } from "@/lib/hooks/use-query-state";
import { reminderText } from "@/lib/reminders";
import { useDorm } from "@/lib/store/dorm-store";
import { toast } from "@/lib/store/toast-store";
import { useUi } from "@/lib/store/ui-store";

const VISIBLE = 5;

function TaskCard({ title, count, icon, action, children }: { title: string; count: number; icon: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <Card className="flex flex-col">
      <header className="flex items-center gap-2.5 border-b border-line px-5 py-4">
        <span className="grid size-8 place-items-center rounded-full bg-paper-2 text-ink-2">{icon}</span>
        <h3 className="flex-1 text-[15px] font-semibold whitespace-nowrap">{title} <span className="tnum ml-1 font-normal text-muted">{count}</span></h3>
        {action}
      </header>
      <div className="flex-1">{children}</div>
    </Card>
  );
}

function Row({ name, sub, aside, onOpen, accent }: { name: string; sub: ReactNode; aside: ReactNode; onOpen: () => void; accent?: string }) {
  return (
    <li className="flex items-center gap-3 px-5 py-3">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <Avatar name={name} size={36} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium hover:underline">{name}</span>
          <span className={cn("block truncate text-xs", accent ?? "text-muted")}>{sub}</span>
        </span>
      </button>
      {aside}
    </li>
  );
}

function ShowMore({ total, isOpen, onToggle }: { total: number; isOpen: boolean; onToggle: () => void }) {
  if (total <= VISIBLE) return null;
  return (
    <button type="button" onClick={onToggle} className="w-full border-t border-line py-3 text-[13px] font-medium text-ink-2 hover:bg-paper/50">
      {isOpen ? "Свернуть" : `Ещё ${total - VISIBLE}`}
    </button>
  );
}

export function TaskLists() {
  const { idx, data } = useDormData();
  const openResident = useResidentLink();
  const open = useUi((s) => s.open);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const toggle = (k: string) => setExpanded((e) => ({ ...e, [k]: !e[k] }));
  const take = <T,>(k: string, list: T[]) => (expanded[k] ? list : list.slice(0, VISIBLE));

  const owing = debtors(idx);
  const leaving = leavingSoon(idx);
  const arriving = arrivalsSoon(idx);
  const remindedToday = new Set(
    data.chats.filter((c) => c.messages.some((m) => m.from === "us" && m.at.startsWith(idx.today) && m.text.includes("Напоминаем"))).map((c) => c.residentId),
  );

  const remind = async (ids: string[]) => {
    const rows = ids.map((id) => idx.rowByResident.get(id)).filter((r) => r !== undefined);
    const res = await useDorm.getState().sendMessages(rows.map((r) => ({ residentId: r.resident.id, text: reminderText(r) })));
    toast(res.ok ? (rows.length > 1 ? `Напоминания ушли ${countLabel(rows.length, ["жильцу", "жильцам", "жильцам"])}` : "Напоминание отправлено в WhatsApp") : res.error, res.ok ? "ok" : "error");
  };
  const pending = owing.filter((r) => !remindedToday.has(r.resident.id));

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <TaskCard title="Не оплатили" count={owing.length} icon={<BellRing size={16} />}
        action={pending.length > 1 ? <Button size="sm" variant="ghost" icon={<Send size={14} />} onClick={() => remind(pending.map((r) => r.resident.id))}>Напомнить всем</Button> : null}>
        {owing.length === 0 ? <Empty title="Долгов нет" /> : (
          <ul className="divide-y divide-line">
            {take("debt", owing).map((r) => (
              <Row key={r.stay.id} name={r.resident.fullName} onOpen={() => openResident(r.resident.id)} accent="text-debt"
                sub={<>{money(r.totalDebt)} · {countLabel(r.account.overdueDays, DAYS)}</>}
                aside={remindedToday.has(r.resident.id)
                  ? <span className="text-xs text-muted">отправлено</span>
                  : <Button size="sm" onClick={() => remind([r.resident.id])}>Напомнить</Button>} />
            ))}
          </ul>
        )}
        <ShowMore total={owing.length} isOpen={!!expanded.debt} onToggle={() => toggle("debt")} />
      </TaskCard>

      <TaskCard title="Выезд на неделе" count={leaving.length} icon={<DoorOpen size={16} />}>
        {leaving.length === 0 ? <Empty title="Никто не выезжает" /> : (
          <ul className="divide-y divide-line">
            {take("out", leaving).map((r) => {
              const isOverdue = (r.stay.checkOut ?? "") < idx.today;
              return (
                <Row key={r.stay.id} name={r.resident.fullName} onOpen={() => openResident(r.resident.id)}
                  sub={`${r.place.building.short} · кв. ${r.place.apartment.number}`}
                  aside={<span className={cn("text-right text-xs font-medium whitespace-nowrap", isOverdue ? "text-debt" : "text-leaving-ink")}>{isOverdue ? "просрочен · " : ""}{relativeDay(r.stay.checkOut!, idx.today)}</span>} />
              );
            })}
          </ul>
        )}
        <ShowMore total={leaving.length} isOpen={!!expanded.out} onToggle={() => toggle("out")} />
      </TaskCard>

      <TaskCard title="Заселение по брони" count={arriving.length} icon={<KeyRound size={16} />}>
        {arriving.length === 0 ? <Empty title="Броней на неделю нет" /> : (
          <ul className="divide-y divide-line">
            {take("in", arriving).map((b) => (
              <Row key={b.bed.id} name={b.booking!.fullName} onOpen={() => open({ kind: "apartment", apartmentId: b.apartment.id })} accent="text-booked"
                sub={`${relativeDay(b.booking!.from, idx.today)} · ${b.building.short} · кв. ${b.apartment.number}`}
                aside={<Button size="sm" variant="primary" onClick={() => open({ kind: "checkin", bedId: b.bed.id, mode: "checkin" })}>Заселить</Button>} />
            ))}
          </ul>
        )}
        <ShowMore total={arriving.length} isOpen={!!expanded.in} onToggle={() => toggle("in")} />
      </TaskCard>
    </div>
  );
}
