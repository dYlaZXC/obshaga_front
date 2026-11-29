"use client";

import { cn } from "@/lib/cn";
import { MessageCircle, Search } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/app/AppShell";
import { useDormData } from "@/components/app/DormProvider";
import { Avatar, Card, Empty } from "@/components/ui/Bits";
import { timeOf } from "@/lib/format";
import { useQueryState } from "@/lib/hooks/use-query-state";
import { useDorm } from "@/lib/store/dorm-store";
import { ChatThread } from "./ChatThread";

export function ChatsView() {
  const { data, idx, today } = useDormData();
  const [active, setActive] = useQueryState<string>("c", "");
  const [q, setQ] = useState("");
  const query = useDeferredValue(q.trim().toLowerCase());

  const list = useMemo(
    () =>
      data.chats
        .map((c) => ({ chat: c, resident: idx.residentById.get(c.residentId), last: c.messages[c.messages.length - 1] }))
        .filter((x) => x.resident && (!query || x.resident.fullName.toLowerCase().includes(query)))
        .sort((a, b) => (b.last?.at ?? "").localeCompare(a.last?.at ?? "")),
    [data.chats, idx.residentById, query],
  );

  // Opening a conversation marks it read — same as WhatsApp.
  const unread = data.chats.find((c) => c.residentId === active)?.unread ?? 0;
  useEffect(() => {
    if (active && unread > 0) useDorm.getState().markChatRead(active);
  }, [active, unread]);

  const activeResident = active ? idx.residentById.get(active) : undefined;

  return (
    <div className="animate-rise">
      <PageHeader eyebrow="WhatsApp жильцов в одном окне" isScoped title="Чаты" />
      <Card className="grid h-[calc(100dvh-210px)] min-h-[480px] grid-cols-1 overflow-hidden md:grid-cols-[320px_minmax(0,1fr)] lg:h-[calc(100dvh-160px)]">
        <aside aria-label="Диалоги" className={cn("flex min-h-0 flex-col border-line md:border-r", activeResident && "hidden md:flex")}>
          <div className="border-b border-line p-3">
            <label className="relative block">
              <span className="sr-only">Поиск по чатам</span>
              <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск" className="h-9 w-full rounded-[9px] bg-paper/70 pr-3 pl-8 text-sm outline-none focus:bg-white focus:ring-1 focus:ring-line-strong" />
            </label>
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {list.length === 0 && <li className="p-6 text-center text-sm text-muted">Нет чатов</li>}
            {list.map(({ chat, resident, last }) => (
              <li key={chat.residentId}>
                <button type="button" onClick={() => setActive(chat.residentId)}
                  className={cn("flex w-full items-center gap-3 px-3 py-3 text-left transition-colors", active === chat.residentId ? "bg-paper-2/70" : "hover:bg-paper/60")}>
                  <Avatar name={resident!.fullName} size={42} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn("truncate text-sm", chat.unread ? "font-semibold" : "font-medium")}>{resident!.fullName}</span>
                      {last && <span className={cn("tnum shrink-0 text-[11px]", chat.unread ? "font-semibold text-free" : "text-faint")}>{last.at.startsWith(today) ? timeOf(last.at) : last.at.slice(8, 10) + "." + last.at.slice(5, 7)}</span>}
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className={cn("min-w-0 flex-1 truncate text-[13px]", chat.unread ? "text-ink-2" : "text-muted")}>{last?.from === "us" ? "Вы: " : ""}{last?.text}</span>
                      {chat.unread > 0 && <span className="tnum grid h-5 min-w-5 place-items-center rounded-full bg-free px-1.5 text-[11px] font-semibold text-white">{chat.unread}</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <section className={cn("min-h-0 min-w-0", !activeResident && "hidden md:block")}>
          {activeResident ? (
            <ChatThread key={activeResident.id} residentId={activeResident.id} onBack={() => setActive(null)} />
          ) : (
            <div className="grid h-full place-items-center"><Empty icon={<MessageCircle size={20} />} title="Выберите чат">Сообщения уходят жильцам в WhatsApp</Empty></div>
          )}
        </section>
      </Card>
    </div>
  );
}
