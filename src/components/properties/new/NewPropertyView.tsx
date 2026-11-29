"use client";

import { Building2, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PageHeader } from "@/components/app/AppShell";
import { useDormData } from "@/components/app/DormProvider";
import { Empty } from "@/components/ui/Bits";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { capacitiesOf, planProperty, validateNewProperty } from "@/lib/domain/property-actions";
import { BEDS, countLabel } from "@/lib/format";
import { useDorm } from "@/lib/store/dorm-store";
import { toast } from "@/lib/store/toast-store";
import { BuildingFields } from "./BuildingFields";
import { emptyForm, newBuilding, toInput, type BuildingForm } from "./form-model";
import { PricesSection } from "./PricesSection";
import { PropertyPreview } from "./PropertyPreview";

/**
 * "Новый объект": the owner describes a dorm by the shape of its buildings and
 * gets every apartment, room and bed generated, empty and priced. The preview
 * redraws the site model as they type.
 */
export function NewPropertyView() {
  const role = useDorm((s) => s.role);
  const addProperty = useDorm((s) => s.addProperty);
  const setScope = useDorm((s) => s.setScope);
  const { full } = useDormData();
  const router = useRouter();
  const [form, setForm] = useState(emptyForm);
  const [isTried, setTried] = useState(false);
  const [isSaving, setSaving] = useState(false);

  if (role !== "owner") {
    return (
      <div className="animate-rise">
        <PageHeader eyebrow="Объекты" title="Новый объект" />
        <Empty icon={<Building2 size={20} />} title="Добавлять объекты может только владелец">
          Попросите владельца организации добавить общежитие и дать вам к нему доступ.
        </Empty>
      </div>
    );
  }

  const input = toInput(form);
  const problem = validateNewProperty(full, input);
  const plan = planProperty(input.buildings);

  const setBuilding = (i: number, next: BuildingForm) =>
    setForm((f) => ({ ...f, buildings: f.buildings.map((b, k) => (k === i ? next : b)) }));
  const addBuilding = (from?: BuildingForm) =>
    setForm((f) => ({ ...f, buildings: [...f.buildings, newBuilding(f.buildings.length, from)] }));
  const removeBuilding = (i: number) => setForm((f) => ({ ...f, buildings: f.buildings.filter((_, k) => k !== i) }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problem || isSaving) return;
    setSaving(true);
    const r = await addProperty(input);
    setSaving(false);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    setScope(r.propertyId);
    toast(`Объект «${input.name.trim()}» добавлен: ${countLabel(plan.beds, BEDS)}`, "ok");
    router.push("/board?v=building");
  };

  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Объекты" title="Новый объект" />

      <form onSubmit={(e) => void submit(e)} noValidate className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="grid min-w-0 gap-5">
          <section aria-labelledby="np-main" className="rounded-lg border border-line bg-surface p-4 shadow-card">
            <h2 id="np-main" className="mb-3 text-[15px] font-semibold">Общежитие</h2>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <Field label="Название общежития" hint="Так объект будет называться в списке и в переключателе">
                <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Общежитие на Сатпаева" maxLength={80} autoFocus />
              </Field>
              <Field label="Город">
                <Input value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} maxLength={60} />
              </Field>
            </div>
          </section>

          <section aria-labelledby="np-buildings" className="grid gap-3">
            <div className="flex items-baseline justify-between">
              <h2 id="np-buildings" className="text-[15px] font-semibold">Корпуса</h2>
              <span className="text-xs text-muted">{form.buildings.length} · {countLabel(plan.beds, BEDS)}</span>
            </div>
            {form.buildings.map((b, i) => (
              <BuildingFields key={b.key} value={b} index={i} onChange={(next) => setBuilding(i, next)}
                onDuplicate={() => addBuilding(b)} onRemove={form.buildings.length > 1 ? () => removeBuilding(i) : null} />
            ))}
            <Button icon={<Plus size={16} />} onClick={() => addBuilding()} className="justify-self-start">Добавить корпус</Button>
          </section>

          <PricesSection capacities={capacitiesOf(input.buildings)} prices={form.prices}
            onChange={(c, v) => setForm((f) => ({ ...f, prices: { ...f.prices, [c]: v } }))} />
        </div>

        <aside className="grid gap-4 xl:sticky xl:top-6">
          <PropertyPreview buildings={input.buildings} prices={input.prices} />
          <div className="rounded-lg border border-line bg-surface p-4 shadow-card">
            {isTried && problem ? (
              <p role="alert" className="mb-3 rounded-md bg-debt-tint px-3 py-2 text-sm text-debt">{problem}</p>
            ) : (
              <p className="mb-3 text-sm text-muted">
                Все места создадутся свободными. Жильцов можно заселять сразу из шахматки.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="primary" size="lg" disabled={isSaving}>{isSaving ? "Создаём…" : "Создать объект"}</Button>
              <Link href="/properties" className="inline-flex h-12 items-center rounded-md px-4 text-[15px] text-ink-2 hover:bg-paper-2/70">Отмена</Link>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
