"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { PageHeader } from "@/components/app/AppShell";
import { useDormData } from "@/components/app/DormProvider";
import { ObjectsTabs } from "@/components/properties/ObjectsTabs";
import { AnalyticsSection } from "./AnalyticsSection";

/** "Объекты → Аналитика". Compares dorms, so it needs more than one. */
export function AnalyticsView() {
  const { allowed } = useDormData();
  const router = useRouter();
  const isSingle = allowed.length <= 1;

  useEffect(() => {
    if (isSingle) router.replace("/board");
  }, [isSingle, router]);

  if (isSingle) return null;
  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Объекты" title="Аналитика" />
      <ObjectsTabs />
      <AnalyticsSection />
    </div>
  );
}
