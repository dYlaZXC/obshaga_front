"use client";

import { Building2, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { PageHeader } from "@/components/app/AppShell";
import { useDormData } from "@/components/app/DormProvider";
import { Empty } from "@/components/ui/Bits";
import { Button, IconButton } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { whyKeepBuilding } from "@/lib/domain/structure-actions";
import { money } from "@/lib/format";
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
