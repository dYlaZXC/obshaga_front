"use client";

import { cn } from "@/lib/cn";
import { ArrowLeft, CheckCheck, IdCard, SendHorizontal, Wallet } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { Avatar, StatusBadge } from "@/components/ui/Bits";
import { Button, IconButton } from "@/components/ui/Button";
import { dateDay, money, relativeDay, timeOf } from "@/lib/format";
import { useResidentLink } from "@/lib/hooks/use-query-state";
import { QUICK_REPLIES } from "@/lib/mock/templates";
import { useDorm } from "@/lib/store/dorm-store";
import { toast } from "@/lib/store/toast-store";
import { useUi } from "@/lib/store/ui-store";

const MAX_LEN = 1000;

export function ChatThread({ residentId, onBack }: { residentId: string; onBack: () => void }) {
  const { data, idx, today } = useDormData();
  const openResident = useResidentLink();
  const open = useUi((s) => s.open);
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const resident = idx.residentById.get(residentId);
  const row = idx.rowByResident.get(residentId);
  const messages = data.chats.find((c) => c.residentId === residentId)?.messages ?? [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  if (!resident) return null;
  const first = resident.fullName.split(" ")[1] ?? resident.fullName;

  const send = async (body = text) => {
    const res = await useDorm.getState().sendMessage({ residentId, text: body.slice(0, MAX_LEN) });
    if (res.ok) setText((now) => (now === body ? "" : now));
    else toast(res.error, "error");
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-line px-3 py-2.5 md:px-4">
        <IconButton label="Назад" onClick={onBack} className="md:hidden"><ArrowLeft size={18} /></IconButton>
        <Avatar name={resident.fullName} size={38} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{resident.fullName}</div>
          <div className="truncate text-xs text-muted">
            {row ? `${row.place.building.short} · кв. ${row.place.apartment.number} · ${resident.phone}` : resident.phone}
          </div>
        </div>
        {row && row.place.status !== "busy" && <StatusBadge status={row.place.status} className="hidden sm:inline-flex" />}
        <Button size="sm" variant="ghost" icon={<IdCard size={15} />} onClick={() => openResident(residentId)}><span className="hidden sm:inline">Карточка</span></Button>
        {row && <Button size="sm" variant="primary" icon={<Wallet size={14} />} onClick={() => open({ kind: "pay", stayId: row.stay.id })}><span className="hidden sm:inline">Принять оплату</span></Button>}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto bg-[radial-gradient(var(--color-line)_1px,transparent_1px)] [background-size:18px_18px] px-3 py-4 md:px-6">
        {messages.length === 0 && <p className="mt-10 text-center text-sm text-muted">Напишите первое сообщение</p>}
        <ol className="grid gap-1.5">
          {messages.map((m, i) => {
            const day = m.at.slice(0, 10);
            const showDay = i === 0 || messages[i - 1].at.slice(0, 10) !== day;
            return (
              <li key={m.id} className="contents">
                {showDay && <span className="my-2 justify-self-center rounded-full bg-surface px-3 py-1 text-[11px] font-medium text-muted shadow-card">{day === today ? "Сегодня" : relativeDay(day, today) === "вчера" ? "Вчера" : dateDay(day)}</span>}
                <div className={cn("max-w-[82%] rounded-[14px] px-3 pt-2 pb-1.5 text-[14px] leading-snug shadow-card",
                  m.from === "us" ? "justify-self-end rounded-br-[4px] bg-ink text-paper" : "justify-self-start rounded-bl-[4px] bg-surface")}>
                  <p className="whitespace-pre-wrap">{m.text}</p>
                  <span className={cn("mt-0.5 flex items-center justify-end gap-1 text-[10.5px]", m.from === "us" ? "text-paper/50" : "text-faint")}>
                    {timeOf(m.at)}{m.from === "us" && <CheckCheck size={13} />}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
        <div ref={endRef} />
      </div>

      <footer className="border-t border-line bg-surface p-3">
        <div className="scrollbar-none -mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1">
          {QUICK_REPLIES.filter((q) => q.id !== "remind" || (row?.totalDebt ?? 0) > 0).map((q) => (
            <button key={q.id} type="button"
              onClick={() => setText(q.text({ first, debt: money(row?.totalDebt ?? 0), address: row?.place.building.address ?? "" }))}
              className="h-7 shrink-0 rounded-full border border-line px-3 text-xs font-medium text-ink-2 hover:border-line-strong hover:bg-paper/50">
              {q.label}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, MAX_LEN))} onKeyDown={onKey} rows={1} placeholder="Сообщение" aria-label="Сообщение"
            className="max-h-32 min-h-10 flex-1 resize-none rounded-[12px] border border-line bg-white px-3 py-2.5 text-[14px] outline-none [field-sizing:content] focus:border-ink" />
          <IconButton label="Отправить" onClick={() => void send()} disabled={!text.trim()} className="bg-ink text-paper hover:bg-ink-2 hover:text-paper disabled:opacity-40"><SendHorizontal size={18} /></IconButton>
        </div>
      </footer>
    </div>
  );
}
