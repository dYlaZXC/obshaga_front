"use client";

import { useDormData } from "@/components/app/DormProvider";
import { Segmented } from "@/components/ui/Segmented";
import type { Scope } from "@/lib/domain/scope";
import { useDorm } from "@/lib/store/dorm-store";

/**
 * The property the rest of the app works with (Главная, Жильцы, Деньги,
 * Чаты, Шахматка). It lives here, in "Объекты", not in the sidebar.
 */
export function ScopePicker() {
  const { scope, allowed } = useDormData();
  const role = useDorm((s) => s.role);
  const setScope = useDorm((s) => s.setScope);
  if (allowed.length <= 1) return null;

  const options = [
    ...(role === "owner" ? [{ value: "all" as Scope, label: "Все объекты" }] : []),
    ...allowed.map((p) => ({ value: p.id as Scope, label: p.name })),
  ];

  return (
    <section aria-labelledby="scope-title" className="mb-5 grid gap-2 md:flex md:items-center md:gap-4">
      <h2 id="scope-title" className="shrink-0 text-[13px] text-muted">Работать с объектом</h2>
      <Segmented<Scope> label="Объект" value={scope} onChange={setScope} options={options} className="min-w-0" />
    </section>
  );
}
