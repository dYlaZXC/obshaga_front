"use client";

import { createContext, use, useEffect, useMemo, useState, type ReactNode } from "react";
import { todayISO } from "@/lib/domain/dates";
import { buildIndex, type DormIndex } from "@/lib/domain/selectors";
import { useDorm } from "@/lib/store/dorm-store";
import { allowedProperties, resolveScope, scopeData, type Scope } from "@/lib/domain/scope";
import { DEMO_ADMIN_ACCESS } from "@/lib/mock/seed";
import { isVoided, withoutVoided } from "@/lib/domain/corrections";
import type { DormData, ISODate, Payment, Property } from "@/lib/types";

interface DormContextValue {
  /** Data narrowed to the current property (or everything for "Все объекты"). */
  data: DormData;
  idx: DormIndex;
  today: ISODate;
  /** Unscoped data, for the cross-property summary only. */
  full: DormData;
  scope: Scope;
  /** Properties this user may switch between. */
  allowed: Property[];
  /** Cancelled payments: shown in a resident's history, left out of `data` and every sum. */
  voided: Payment[];
}

const DormContext = createContext<DormContextValue | null>(null);

export function useDormData(): DormContextValue {
  const v = use(DormContext);
  if (!v) throw new Error("useDormData must be used inside <DormProvider>");
  return v;
}

/**
 * `today` is read on the client only: reading the clock during the server
 * prerender is both wrong (server time zone) and rejected by Next 16.
 * The day also rolls over while a tab stays open overnight — re-check on focus.
 */
function useToday(): ISODate | null {
  const [today, setToday] = useState<ISODate | null>(null);
  useEffect(() => {
    const sync = () => setToday(todayISO());
    sync();
    window.addEventListener("focus", sync);
    return () => window.removeEventListener("focus", sync);
  }, []);
  return today;
}

/**
 * Narrows the data to the selected property and indexes it. `source` says
 * whose data: the demo (seeded in this browser) or the signed-in user's
 * (loaded from Django by LiveGate). Nothing renders on the server: the store
 * is rehydrated on mount by AppFrame.
 */
export function DormProvider({ source, children, fallback }: { source: "demo" | "live"; children: ReactNode; fallback: ReactNode }) {
  const raw = useDorm((s) => (source === "demo" ? s.data : s.live.data));
  const data = useMemo(() => (raw ? withoutVoided(raw) : null), [raw]);
  const voided = useMemo(() => raw?.payments.filter(isVoided) ?? [], [raw]);
  const role = useDorm((s) => s.role);
  const wanted = useDorm((s) => s.scope);
  const today = useToday();

  useEffect(() => {
    if (source === "demo") useDorm.getState().ensureData();
  }, [source]);

  const propertyIds = useMemo(() => data?.properties.map((p) => p.id) ?? [], [data]);
  // Live data holds only what the server lets this user see.
  const adminAccess = source === "demo" ? DEMO_ADMIN_ACCESS : propertyIds;
  const scope = resolveScope(wanted, role, propertyIds, adminAccess);
  const scoped = useMemo(() => (data ? scopeData(data, scope) : null), [data, scope]);
  // buildIndex walks ~1.3k beds and ~7k payments: worth memoising.
  const idx = useMemo(() => (scoped && today ? buildIndex(scoped, today) : null), [scoped, today]);
  const allowed = useMemo(() => {
    const ids = allowedProperties(role, propertyIds, adminAccess);
    return data?.properties.filter((p) => ids.includes(p.id)) ?? [];
  }, [data, role, propertyIds, adminAccess]);

  if (!data || !scoped || !idx || !today) return <>{fallback}</>;
  return <DormContext value={{ data: scoped, idx, today, full: data, scope, allowed, voided }}>{children}</DormContext>;
}
