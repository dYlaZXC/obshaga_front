"use client";

import { Plus, Trash2, Wrench } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { Button, IconButton } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import { CONDITIONS, ITEM_QTY_MAX, needsAttention } from "@/lib/domain/inventory";
import { dateShort } from "@/lib/format";
import { useDorm, type Result } from "@/lib/store/dorm-store";
import { toast } from "@/lib/store/toast-store";
import type { InventoryItem, ItemCondition, Room } from "@/lib/types";

async function report(pending: Promise<Result>, ok?: string): Promise<boolean> {
  const r = await pending;
  if (!r.ok) toast(r.error, "error");
  else if (ok) toast(ok, "ok");
  return r.ok;
}

/**
 * «Инвентарь» on the flat card: things by room, plus what the flat shares.
 * Anyone marks a condition (that is how «нужен ремонт» reaches the board);
 * the owner adds and removes things.
 */
export function InventorySection({ apartmentId, rooms }: { apartmentId: string; rooms: Room[] }) {
  const { data } = useDormData();
  const isOwner = useDorm((s) => s.role === "owner");
  const items = data.inventory.filter((i) => i.apartmentId === apartmentId);
  const broken = items.filter(needsAttention).length;
  const groups: { roomId: string | null; title: string }[] = [
    ...rooms.map((r) => ({ roomId: r.id as string | null, title: `Комната ${r.index}` })),
    { roomId: null, title: "Общее в квартире" },
  ];

  return (
    <section aria-labelledby={`inv-${apartmentId}`} className="rounded-md border border-line">
      <header className="flex items-baseline justify-between gap-3 bg-paper/60 px-4 py-2.5">
        <h3 id={`inv-${apartmentId}`} className="text-sm font-semibold">Инвентарь</h3>
        {broken > 0 ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-repair"><Wrench size={12} aria-hidden />требует внимания: {broken}</span>
        ) : items.length > 0 ? <span className="text-xs text-muted">всё в порядке</span> : null}
      </header>
      {items.length === 0 && !isOwner ? (
        <p className="px-4 py-3 text-sm text-muted">Инвентарь не заполнен. Его добавляет владелец в «Настройках объекта».</p>
      ) : (
        <div className="divide-y divide-line">
          {groups.map((g) => {
            const list = items.filter((i) => i.roomId === g.roomId);
            if (list.length === 0 && !isOwner) return null;
            return (
              <div key={g.roomId ?? "flat"} className="px-4 py-2.5">
                <div className="eyebrow mb-1.5">{g.title}</div>
                <ul className="grid gap-1.5">
                  {list.map((item) => <ItemRow key={item.id} item={item} isOwner={isOwner} />)}
                </ul>
                {isOwner && <AddItem apartmentId={apartmentId} roomId={g.roomId} />}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function ItemRow({ item, isOwner }: { item: InventoryItem; isOwner: boolean }) {
  const [note, setNote] = useState(item.note ?? "");
  const isBroken = needsAttention(item);
  const save = (condition: ItemCondition, nextNote: string | null) =>
    report(useDorm.getState().updateItem({ itemId: item.id, condition, quantity: item.quantity, note: nextNote }));

  return (
    <li className={cn("rounded-sm", isBroken && "bg-repair-tint/60 px-2 py-1.5")}>
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-sm">
          {item.name}{item.quantity > 1 && <span className="tnum text-muted"> × {item.quantity}</span>}
          {item.code && <span className="text-xs text-muted"> · №{item.code}</span>}
        </span>
        <Select aria-label={`${item.name}: состояние`} value={item.condition}
          onChange={(e) => void save(e.target.value as ItemCondition, e.target.value === "ok" ? null : note || null)}
          className={cn("h-8 w-auto py-0 text-[13px]", isBroken && "border-repair/40 text-repair")}>
          {CONDITIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Select>
        {isOwner && (
          <IconButton label={`Убрать «${item.name}» из инвентаря`} className="size-8 shrink-0 text-muted hover:text-debt"
            onClick={() => void report(useDorm.getState().removeItem({ itemId: item.id }), `«${item.name}» убрано из инвентаря`)}>
            <Trash2 size={14} />
          </IconButton>
        )}
      </div>
      {isBroken && (
        <form className="mt-1.5 flex gap-1.5" onSubmit={(e) => { e.preventDefault(); void save(item.condition, note || null); }}>
          <Input aria-label={`${item.name}: что случилось`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200}
            placeholder="Что случилось" className="h-8 text-[13px]" />
          <Button type="submit" size="sm" disabled={note === (item.note ?? "")}>Сохранить</Button>
        </form>
      )}
      {isBroken && <p className="mt-1 text-[11px] text-muted">Отметил {item.updatedBy} · {dateShort(item.updatedAt)}</p>}
    </li>
  );
}

function AddItem({ apartmentId, roomId }: { apartmentId: string; roomId: string | null }) {
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await report(useDorm.getState().addItem({ apartmentId, roomId, name, quantity: Number(qty) }), `«${name.trim()}» добавлено`);
    if (ok) {
      setName("");
      setQty("1");
    }
  };
  return (
    <form onSubmit={(e) => void submit(e)} className="mt-2 flex gap-1.5">
      <Input aria-label="Новая вещь" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Добавить вещь" className="h-8 text-[13px]" />
      <Input aria-label="Количество" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, "").slice(0, 2))}
        className="tnum h-8 w-14 text-[13px]" max={ITEM_QTY_MAX} />
      <IconButton type="submit" label="Добавить вещь" disabled={name.trim().length < 2} className="size-8 shrink-0 border border-line">
        <Plus size={14} />
      </IconButton>
    </form>
  );
}
