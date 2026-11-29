"use client";

import { cn } from "@/lib/cn";
import { BedDouble, CornerDownLeft, Search, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Avatar, StatusBadge } from "@/components/ui/Bits";
import { phoneDigits } from "@/lib/domain/phone";
import { useResidentLink } from "@/lib/hooks/use-query-state";
import { money } from "@/lib/format";
import { useDorm } from "@/lib/store/dorm-store";
import type { BedStatus } from "@/lib/types";
import { useUi } from "@/lib/store/ui-store";
import { useDormData } from "./DormProvider";
import { navFor } from "./nav";

const MAX_RESULTS = 8;

type Item =
  | { kind: "resident"; id: string; title: string; sub: string; run: () => void; status: BedStatus }
  | { kind: "page" | "action"; id: string; title: string; sub: string; run: () => void };

/** One search over residents (name / phone / apartment), pages and actions. */
export function CommandPalette() {
  const isOpen = useUi((s) => s.isPaletteOpen);
  const setPalette = useUi((s) => s.setPalette);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (isOpen && !el.open) el.showModal();
    if (!isOpen && el.open) el.close();
  }, [isOpen]);

  return (
    <dialog ref={ref} aria-label="Поиск" onCancel={(e) => { e.preventDefault(); setPalette(false); }}
      onClick={(e) => e.target === e.currentTarget && setPalette(false)}
      className="sheet fixed inset-0 flex h-dvh w-screen items-start justify-center">
      <div className="sheet-panel anim-center mx-3 mt-[8vh] w-full max-w-[600px] overflow-hidden md:mt-[14vh] rounded-lg border border-line bg-surface shadow-float">
        {isOpen && <PaletteBody onDone={() => setPalette(false)} />}
      </div>
    </dialog>
  );
}

function PaletteBody({ onDone }: { onDone: () => void }) {
  const { idx, allowed } = useDormData();
  const role = useDorm((s) => s.role);
  const router = useRouter();
  const openResident = useResidentLink();
  const open = useUi((s) => s.open);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  // Not deferred: Enter must act on exactly the list the user sees.
  const query = q.trim().toLowerCase();

  const items = useMemo((): Item[] => {
    const go = (fn: () => void) => () => { onDone(); fn(); };
    const pages: Item[] = navFor(role, allowed.length).flatMap((n): Item[] => [
      { kind: "page", id: n.href, title: n.label, sub: `Перейти · ${n.shortcut}`, run: go(() => router.push(n.href)) },
      ...(n.children ?? [])
        .filter((c) => c.href !== n.href)
        .map((c): Item => ({ kind: "page", id: c.href, title: c.label, sub: `${n.label} · раздел`, run: go(() => router.push(c.href)) })),
    ]);
    const actions: Item[] = [
      { kind: "action", id: "checkin", title: "Заселить жильца", sub: "Выбрать свободное место", run: () => open({ kind: "checkin", bedId: null, mode: "checkin" }) },
      { kind: "action", id: "book", title: "Новая бронь", sub: "Забронировать место", run: () => open({ kind: "checkin", bedId: null, mode: "book" }) },
    ];
    if (!query) return [...actions, ...pages];

    const digits = query.replace(/\D/g, "");
    const residents: Item[] = idx.rows
      .filter((r) =>
        r.resident.fullName.toLowerCase().includes(query) ||
        (digits.length >= 3 && phoneDigits(r.resident.phone).includes(digits)) ||
        (/^\d{1,3}$/.test(query) && String(r.place.apartment.number) === query))
      .slice(0, MAX_RESULTS)
      .map((r) => ({
        kind: "resident", id: r.resident.id, title: r.resident.fullName, status: r.place.status,
        sub: `${r.place.building.short} · кв. ${r.place.apartment.number} · ${r.resident.phone}${r.totalDebt ? ` · долг ${money(r.totalDebt)}` : ""}`,
        run: go(() => openResident(r.resident.id)),
      }));
    const match = (i: Item) => i.title.toLowerCase().includes(query);
    return [...residents, ...actions.filter(match), ...pages.filter(match)];
  }, [query, idx.rows, role, allowed.length, router, openResident, open, onDone]);

  const safeActive = Math.min(active, Math.max(0, items.length - 1));

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    if (e.key === "Enter") { e.preventDefault(); items[safeActive]?.run(); }
  };

  return (
    <>
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search size={18} className="text-muted" />
        <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={onKey}
          placeholder="Имя, телефон или номер квартиры" aria-label="Поиск"
          role="combobox" aria-haspopup="listbox" aria-autocomplete="list" aria-expanded={items.length > 0} aria-controls="palette-list" aria-activedescendant={items[safeActive] ? `pal-${items[safeActive].id}` : undefined}
          className="h-14 flex-1 bg-transparent text-[16px] outline-none placeholder:text-faint" />
      </div>
      <ul id="palette-list" role="listbox" className="max-h-[56dvh] overflow-y-auto p-2">
        {items.length === 0 && <li className="px-3 py-10 text-center text-sm text-muted">Никого не нашли</li>}
        {items.map((it, i) => (
          // Options are not focusable: focus stays in the combobox (aria-activedescendant).
          <li key={`${it.kind}-${it.id}`} id={`pal-${it.id}`} role="option" aria-selected={i === safeActive}
            onMouseMove={() => setActive(i)} onClick={it.run}
            className={cn("flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left", i === safeActive && "bg-paper-2/80")}>
              {it.kind === "resident" ? <Avatar name={it.title} size={32} /> : (
                <span className="grid size-8 place-items-center rounded-full bg-paper-2 text-muted">{it.kind === "action" ? <BedDouble size={15} /> : <User size={15} />}</span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{it.title}</span>
                <span className="block truncate text-xs text-muted">{it.sub}</span>
              </span>
              {it.kind === "resident" && it.status !== "busy" && <StatusBadge status={it.status} />}
              {i === safeActive && <CornerDownLeft size={14} className="text-faint" />}
          </li>
        ))}
      </ul>
    </>
  );
}
