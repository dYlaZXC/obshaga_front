"use client";

import { Building2, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PageHeader } from "@/components/app/AppShell";
import { useDormData } from "@/components/app/DormProvider";
import { Empty } from "@/components/ui/Bits";
import { Button } from "@/components/ui/Button";
import { capacitiesOf, existingOf, planProperty, pricesOf, validateBuildings } from "@/lib/domain/property-actions";
import { BEDS, countLabel } from "@/lib/format";
import { useDorm } from "@/lib/store/dorm-store";
import { toast } from "@/lib/store/toast-store";
import type { Property } from "@/lib/types";
import { BuildingFields } from "./BuildingFields";
import { newBuilding, toInput, type BuildingForm } from "./form-model";
import { PricesSection } from "./PricesSection";
import { PropertyPreview } from "./PropertyPreview";

/**
 * "Новый корпус": more buildings for the property being worked on, described
 * the same way as on "Новый объект". Prices start from the property's own.
 */
export function AddBuildingView() {
  const role = useDorm((s) => s.role);
  const { data, scope } = useDormData();

  if (role !== "owner") {
    return (
      <Shell>
        <Empty icon={<Building2 size={20} />} title="Добавлять корпуса может только владелец">
          Попросите владельца организации добавить корпус.
        </Empty>
      </Shell>
    );
  }
  const property = scope === "all" ? undefined : data.properties[0];
  if (!property) {
    return (
      <Shell>
        <Empty icon={<Building2 size={20} />} title="Сначала выберите объект">
          <Link href="/properties" className="underline underline-offset-4">Откройте «Объекты»</Link> и выберите общежитие, в которое добавить корпус.
        </Empty>
      </Shell>
    );
  }
  return <AddBuildingForm key={property.id} property={property} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Объекты" title="Новый корпус" />
      {children}
    </div>
  );
}

function AddBuildingForm({ property }: { property: Property }) {
  const addBuildings = useDorm((s) => s.addBuildings);
  const { full } = useDormData();
  const router = useRouter();
  const existing = existingOf(full, property.id);
  const [buildings, setBuildings] = useState<BuildingForm[]>(() => [newBuilding(existing.names.length)]);
  const [prices, setPrices] = useState<Record<number, string>>(() =>
    Object.fromEntries(Object.entries(pricesOf(full, property.id)).map(([c, p]) => [c, String(p)])));
  const [isTried, setTried] = useState(false);
  const [isSaving, setSaving] = useState(false);

  const input = toInput({ name: property.name, city: property.city, buildings, prices });
  const problem = validateBuildings(input.buildings, input.prices, existing);
  const plan = planProperty(input.buildings);

  const setBuilding = (i: number, next: BuildingForm) => setBuildings((list) => list.map((b, k) => (k === i ? next : b)));
  const addOne = (from?: BuildingForm) => setBuildings((list) => [...list, newBuilding(existing.names.length + list.length, from)]);
  const removeOne = (i: number) => setBuildings((list) => list.filter((_, k) => k !== i));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problem || isSaving) return;
    setSaving(true);
    const r = await addBuildings({ propertyId: property.id, buildings: input.buildings, prices: input.prices });
    setSaving(false);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    const what = input.buildings.length === 1 ? `Корпус «${input.buildings[0].name.trim()}» добавлен` : `Добавлено корпусов: ${input.buildings.length}`;
    toast(`${what}: ${countLabel(plan.beds, BEDS)}`, "ok");
    router.push("/board?v=building");
  };

  return (
    <div className="animate-rise">
      <PageHeader eyebrow={property.name} title="Новый корпус" />

      <form onSubmit={(e) => void submit(e)} noValidate className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="grid min-w-0 gap-5">
          <p className="text-sm text-muted">
            Сейчас в объекте {countLabel(existing.names.length, ["корпус", "корпуса", "корпусов"])} и {countLabel(existing.beds, BEDS)}
            {existing.names.length ? `: ${existing.names.join(", ")}` : ""}.
          </p>
          <section aria-labelledby="ab-buildings" className="grid gap-3">
            <div className="flex items-baseline justify-between">
              <h2 id="ab-buildings" className="text-[15px] font-semibold">{buildings.length > 1 ? "Описание корпусов" : "Описание корпуса"}</h2>
              <span className="text-xs text-muted">+{countLabel(plan.beds, BEDS)}</span>
            </div>
            {buildings.map((b, i) => (
              <BuildingFields key={b.key} value={b} index={existing.names.length + i} onChange={(next) => setBuilding(i, next)}
                onDuplicate={() => addOne(b)} onRemove={buildings.length > 1 ? () => removeOne(i) : null} />
            ))}
            <Button icon={<Plus size={16} />} onClick={() => addOne()} className="justify-self-start">Ещё корпус</Button>
          </section>

          <PricesSection capacities={capacitiesOf(input.buildings)} prices={prices} onChange={(c, v) => setPrices((p) => ({ ...p, [c]: v }))} />
        </div>

        <aside className="grid gap-4 xl:sticky xl:top-6">
          <PropertyPreview buildings={input.buildings} prices={input.prices} />
          <div className="rounded-lg border border-line bg-surface p-4 shadow-card">
            {isTried && problem ? (
              <p role="alert" className="mb-3 rounded-md bg-debt-tint px-3 py-2 text-sm text-debt">{problem}</p>
            ) : (
              <p className="mb-3 text-sm text-muted">Все места создадутся свободными. Жильцы и брони в других корпусах не меняются.</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="primary" size="lg" disabled={isSaving}>
                {isSaving ? "Добавляем…" : buildings.length > 1 ? "Добавить корпуса" : "Добавить корпус"}
              </Button>
              <Link href="/board" className="inline-flex h-12 items-center rounded-md px-4 text-[15px] text-ink-2 hover:bg-paper-2/70">Отмена</Link>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
