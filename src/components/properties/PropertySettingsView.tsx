"use client";

import { Building2, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { PageHeader } from "@/components/app/AppShell";
import { useDormData } from "@/components/app/DormProvider";
import { Empty } from "@/components/ui/Bits";
import { Button, IconButton } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { kitFor, type KitLine, type KitTarget } from "@/lib/domain/inventory";
import { whyKeepBuilding } from "@/lib/domain/structure-actions";
import { countLabel, money } from "@/lib/format";
import { useDorm, type Result } from "@/lib/store/dorm-store";
import { toast } from "@/lib/store/toast-store";
import type { Building, DormData, Property } from "@/lib/types";

/**
 * «Настройки объекта» (owner): names and addresses, prices per building and
 * room size, removing a building nobody ever lived in.
 */
export function PropertySettingsView() {
  const role = useDorm((s) => s.role);
  const { data, scope } = useDormData();
  const property = scope === "all" ? undefined : data.properties[0];

  if (role !== "owner" || !property) {
    return (
      <div className="animate-rise">
        <PageHeader eyebrow="Объекты" title="Настройки объекта" />
        <Empty icon={<Building2 size={20} />} title={role !== "owner" ? "Менять объект может только владелец" : "Сначала выберите объект"}>
          {role === "owner" && <><Link href="/properties" className="underline underline-offset-4">Откройте «Объекты»</Link> и выберите общежитие.</>}
        </Empty>
      </div>
    );
  }
  return (
    <div className="animate-rise">
      <PageHeader eyebrow={property.name} title="Настройки объекта" />
      {/* minmax(0,1fr): the price table scrolls inside its card instead of widening the page on phones */}
      <div className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-6">
        <PropertyForm key={`${property.id}:${property.name}:${property.city}`} property={property} />
        <Buildings data={data} />
        <Prices data={data} />
        <Kits key={data.buildings.map((b) => b.id).join()} data={data} />
      </div>
    </div>
  );
}

async function save(action: Promise<Result>, ok: string): Promise<boolean> {
  const r = await action;
  toast(r.ok ? ok : r.error, r.ok ? "ok" : "error");
  return r.ok;
}

function Card({ title, hint, children, action }: { title: string; hint?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-lg border border-line bg-surface p-4 shadow-card md:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function PropertyForm({ property }: { property: Property }) {
  const [name, setName] = useState(property.name);
  const [city, setCity] = useState(property.city);
  const isChanged = name !== property.name || city !== property.city;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void save(useDorm.getState().updateProperty({ propertyId: property.id, name, city }), "Объект сохранён");
  };
  return (
    <Card title="Общежитие">
      <form onSubmit={submit} className="grid items-end gap-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto]">
        <Field label="Название"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></Field>
        <Field label="Город"><Input value={city} onChange={(e) => setCity(e.target.value)} maxLength={60} /></Field>
        <Button type="submit" variant="primary" disabled={!isChanged}>Сохранить</Button>
      </form>
    </Card>
  );
}

function Buildings({ data }: { data: DormData }) {
  return (
    <Card title="Корпуса" hint="Удалить можно только корпус, в котором никто не жил и нет броней."
      action={<Link href="/properties/buildings/new" className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line px-3 text-sm font-medium hover:bg-paper-2/70"><Plus size={15} aria-hidden />Корпус</Link>}>
      <ul className="grid gap-3">
        {data.buildings.map((b) => <BuildingRow key={`${b.id}:${b.name}:${b.address}`} building={b} data={data} />)}
      </ul>
    </Card>
  );
}

function BuildingRow({ building, data }: { building: Building; data: DormData }) {
  const [name, setName] = useState(building.name);
  const [address, setAddress] = useState(building.address);
  const [isConfirming, setConfirming] = useState(false);
  const why = whyKeepBuilding(data, building.id);
  const isChanged = name !== building.name || address !== building.address;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void save(useDorm.getState().updateBuilding({ buildingId: building.id, name, address }), `Корпус «${name.trim()}» сохранён`);
  };
  const remove = () => void save(useDorm.getState().deleteBuilding({ buildingId: building.id }), `Корпус «${building.name}» удалён`);

  return (
    <li className="rounded-md border border-line bg-white p-3">
      <form onSubmit={submit} className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto_auto]">
        <Field label="Название"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></Field>
        <Field label="Адрес"><Input value={address} onChange={(e) => setAddress(e.target.value)} maxLength={120} /></Field>
        <div className="flex gap-2 sm:contents">
          <Button type="submit" disabled={!isChanged} className="flex-1 sm:flex-none">Сохранить</Button>
          {isConfirming ? (
            <span className="flex gap-1">
              <Button variant="danger" onClick={remove}>Удалить</Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>Нет</Button>
            </span>
          ) : (
            <IconButton label={why ? `Нельзя удалить: ${why}` : `Удалить корпус «${building.name}»`} disabled={Boolean(why)}
              onClick={() => setConfirming(true)} className="size-10 shrink-0 text-muted hover:text-debt disabled:opacity-40">
              <Trash2 size={16} />
            </IconButton>
          )}
        </div>
      </form>
    </li>
  );
}

/** Price per bed by building and room size; "разные" when the rooms of one size differ. */
function Prices({ data }: { data: DormData }) {
  const apartmentBuilding = new Map(data.apartments.map((a) => [a.id, a.buildingId]));
  const cells = new Map<string, Set<number>>();
  for (const r of data.rooms) {
    const key = `${apartmentBuilding.get(r.apartmentId)}:${r.capacity}`;
    cells.set(key, (cells.get(key) ?? new Set()).add(r.price));
  }
  const capacities = [...new Set(data.rooms.map((r) => r.capacity))].sort((a, b) => a - b);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const changed = Object.entries(draft).filter(([key, v]) => {
    const prices = cells.get(key);
    return v.trim() !== "" && !(prices?.size === 1 && prices.has(Number(v)));
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    for (const [key, v] of changed) {
      const [buildingId, capacity] = key.split(":");
      const ok = await save(useDorm.getState().setBuildingPrices({ buildingId, capacity: Number(capacity), price: Number(v) }),
        `${data.buildings.find((b) => b.id === buildingId)?.name}: ${capacity}-местные — ${money(Number(v))}`);
      if (!ok) return;
    }
    setDraft({});
  };

  return (
    <Card title="Цены за место в месяц" hint="Новая цена — для новых заселений и броней. Жильцы, которые уже живут, платят по своей цене.">
      <form onSubmit={(e) => void submit(e)}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-2 pr-3 font-medium">Корпус</th>
                {capacities.map((c) => <th key={c} className="px-1.5 py-2 font-medium">{c}-местная, ₸</th>)}
              </tr>
            </thead>
            <tbody>
              {data.buildings.map((b) => (
                <tr key={b.id} className="border-t border-line">
                  <th scope="row" className="py-2 pr-3 text-left font-medium whitespace-nowrap">{b.name}</th>
                  {capacities.map((c) => {
                    const key = `${b.id}:${c}`;
                    const prices = cells.get(key);
                    if (!prices) return <td key={c} className="px-1.5 text-faint">—</td>;
                    const current = prices.size === 1 ? String([...prices][0]) : "";
                    return (
                      <td key={c} className="px-1.5 py-1.5">
                        <Input inputMode="numeric" className="tnum h-9 min-w-24" aria-label={`${b.name}, ${c}-местная, цена`}
                          placeholder={prices.size > 1 ? "разные" : undefined}
                          value={draft[key] ?? current} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value.replace(/\D/g, "").slice(0, 8) }))} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Button type="submit" variant="primary" className="mt-3" disabled={changed.length === 0}>
          {changed.length > 1 ? `Сохранить цены (${changed.length})` : "Сохранить цены"}
        </Button>
      </form>
    </Card>
  );
}

/** «Инвентарь: наборы»: one kit into every room of a size (or every flat) of a building. */
function Kits({ data }: { data: DormData }) {
  const [buildingId, setBuildingId] = useState(data.buildings[0]?.id ?? "");
  const aptsOf = (id: string) => new Set(data.apartments.filter((a) => a.buildingId === id).map((a) => a.id));
  const capacitiesOf = (id: string) => {
    const apts = aptsOf(id);
    return [...new Set(data.rooms.filter((r) => apts.has(r.apartmentId)).map((r) => r.capacity))].sort((a, b) => a - b);
  };
  const aptIds = aptsOf(buildingId);
  const capacities = capacitiesOf(buildingId);
  const [target, setTarget] = useState<KitTarget>(capacities[0] ?? "flat");
  const [lines, setLines] = useState<{ key: number; name: string; qty: string }[]>(() => toLines(kitFor(target)));
  const [isBusy, setBusy] = useState(false);
  const places = target === "flat" ? aptIds.size : data.rooms.filter((r) => aptIds.has(r.apartmentId) && r.capacity === target).length;

  const pick = (next: KitTarget) => {
    setTarget(next);
    setLines(toLines(kitFor(next)));
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setBusy(true);
    const r = await useDorm.getState().applyKit({ buildingId, target, lines: lines.map((l) => ({ name: l.name, quantity: Number(l.qty) })) });
    setBusy(false);
    if (!r.ok) toast(r.error, "error");
    else toast(r.added ? `Добавлено вещей: ${r.added}. Что уже было в комнатах — пропустили` : "Всё из набора уже есть", "ok");
  };

  return (
    <Card title="Инвентарь: наборы" hint="Типовой набор вещей сразу во все комнаты одного размера или во все квартиры корпуса. Что уже есть, не повторится. Отдельные вещи правятся в карточке квартиры.">
      <form onSubmit={(e) => void submit(e)} className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Корпус">
            <Select value={buildingId} onChange={(e) => {
              setBuildingId(e.target.value);
              // the room sizes differ between buildings
              pick(capacitiesOf(e.target.value)[0] ?? "flat");
            }}>
              {data.buildings.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          </Field>
          <Field label="Куда">
            <Select value={String(target)} onChange={(e) => pick(e.target.value === "flat" ? "flat" : Number(e.target.value))}>
              {capacities.map((c) => <option key={c} value={c}>{c}-местные комнаты</option>)}
              <option value="flat">Общее в каждой квартире</option>
            </Select>
          </Field>
        </div>
        <ul className="grid gap-1.5">
          {lines.map((l, i) => (
            <li key={l.key} className="flex gap-1.5">
              <Input aria-label={`Вещь ${i + 1}`} value={l.name} maxLength={60} className="h-9"
                onChange={(e) => setLines((ls) => ls.map((x) => (x.key === l.key ? { ...x, name: e.target.value } : x)))} />
              <Input aria-label={`Вещь ${i + 1}: количество`} inputMode="numeric" value={l.qty} className="tnum h-9 w-16"
                onChange={(e) => setLines((ls) => ls.map((x) => (x.key === l.key ? { ...x, qty: e.target.value.replace(/\D/g, "").slice(0, 2) } : x)))} />
              <IconButton label={`Убрать «${l.name}» из набора`} className="size-9 shrink-0 text-muted hover:text-debt"
                onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                <Trash2 size={15} />
              </IconButton>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="ghost" icon={<Plus size={14} />} onClick={() => setLines((ls) => [...ls, { key: nextKey(), name: "", qty: "1" }])}>Вещь</Button>
          <Button type="submit" variant="primary" className="ml-auto" disabled={isBusy || lines.length === 0 || places === 0}>
            {isBusy ? "Добавляем…" : `Добавить в ${countLabel(places, target === "flat" ? ["квартиру", "квартиры", "квартир"] : ["комнату", "комнаты", "комнат"])}`}
          </Button>
        </div>
      </form>
    </Card>
  );
}

let lineSeq = 0;
const nextKey = () => (lineSeq += 1);
const toLines = (kit: KitLine[]) => kit.map((l) => ({ key: nextKey(), name: l.name, qty: String(l.quantity) }));
