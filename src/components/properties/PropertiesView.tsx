"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { PageHeader } from "@/components/app/AppShell";
import { useDormData } from "@/components/app/DormProvider";
import { useDorm } from "@/lib/store/dorm-store";
import { AddLink } from "./AddLink";
import { ObjectsTabs } from "./ObjectsTabs";
import { PropertiesTable } from "./PropertiesTable";
import { ScopePicker } from "./ScopePicker";

/** "Объекты": the table of dorms — the entry to every board when the user runs several. */
export function PropertiesView({ eyebrow = "Организация", title = "Объекты" }: { eyebrow?: string; title?: string }) {
  const { allowed } = useDormData();
  const role = useDorm((s) => s.role);
  const router = useRouter();
  const isSingle = allowed.length <= 1;

  // One property → the table would be one row; go straight to its board.
  useEffect(() => {
    if (isSingle) router.replace("/board");
  }, [isSingle, router]);

  if (isSingle) return null;
  return (
    <div className="animate-rise">
      <PageHeader eyebrow={eyebrow} title={title}>
        {role === "owner" && (
          <AddLink href="/properties/new" label="Добавить объект" text="Добавить объект" />
        )}
      </PageHeader>
      <ObjectsTabs />
      <ScopePicker />
      <PropertiesTable />
    </div>
  );
}
