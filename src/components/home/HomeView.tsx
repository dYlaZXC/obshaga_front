"use client";

import { PageHeader } from "@/components/app/AppShell";
import { dateLong, greeting } from "@/lib/format";
import { useDorm } from "@/lib/store/dorm-store";
import { useDormData } from "@/components/app/DormProvider";
import { MoneyPanel } from "./MoneyPanel";
import { OccupancyPanel } from "./OccupancyPanel";
import { PropertiesTable } from "@/components/properties/PropertiesTable";
import { TaskLists } from "./TaskLists";

export function HomeView() {
  const role = useDorm((s) => s.role);
  const { today, scope } = useDormData();
  const hour = new Date().getHours();

  return (
    <div className="animate-rise">
      <PageHeader eyebrow={dateLong(today)} isScoped title={`${greeting(hour)}${role === "admin" ? ", администратор" : ""}`} />
      <div className="grid gap-4">
        {scope === "all" && <PropertiesTable />}
        <div className={role === "owner" ? "grid gap-4 lg:grid-cols-[1.05fr_1fr]" : "grid gap-4"}>
          <OccupancyPanel />
          {role === "owner" && <MoneyPanel />}
        </div>
        <section aria-labelledby="todo-title">
          <h2 id="todo-title" className="display mt-4 mb-3 text-lg font-medium">Нужно сделать</h2>
          <TaskLists />
        </section>
      </div>
    </div>
  );
}
