"use client";

import { useMemo } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { freeForPeriod, type Period } from "@/lib/domain/availability";
import { isValidISO } from "@/lib/domain/dates";
import type { BedView } from "@/lib/domain/selectors";
import { useQueryPatch, useQueryState } from "@/lib/hooks/use-query-state";
import type { BedStatus } from "@/lib/types";
import type { Flag } from "@/lib/status";

export type StatusFilter = "all" | BedStatus | Flag;
export type CapFilter = "all" | "2" | "3" | "4" | "5";
export type BoardView = "plan" | "calendar" | "building";

export const STATUS_FILTERS: StatusFilter[] = ["all", "free", "booked", "leaving", "busy", "blocked", "debt", "dirty", "repair"];
export const CAP_FILTERS: CapFilter[] = ["all", "2", "3", "4", "5"];
const VIEWS: BoardView[] = ["plan", "calendar", "building"];

/** Board state lives in the URL, so a filtered view or a found period can be shared as a link. */
export function useBoardFilters() {
  const { data, idx, today } = useDormData();
  const ids = data.buildings.map((b) => b.id);
  const [buildingId, setBuilding] = useQueryState("b", ids[0], ids);
  const [view, setView] = useQueryState<BoardView>("v", "plan", VIEWS);
  const [status, setStatus] = useQueryState<StatusFilter>("s", "all", STATUS_FILTERS);
  const [cap, setCap] = useQueryState<CapFilter>("c", "all", CAP_FILTERS);
  const [from] = useQueryState<string>("pf", "");
  const [until] = useQueryState<string>("pt", "");
  const patch = useQueryPatch();

  const building = data.buildings.find((b) => b.id === buildingId) ?? data.buildings[0];
  const beds = useMemo(() => idx.beds.filter((b) => b.building.id === building.id), [idx.beds, building.id]);

  // "Find a bed for a period": both ends validated, end exclusive (the check-out day).
  const isPeriodValid = isValidISO(from) && (until === "" || (isValidISO(until) && until > from));
  const period: Period | null = isPeriodValid ? { start: from, end: until || null } : null;
  const freeSet = useMemo(
    () => (isPeriodValid ? freeForPeriod(data, { start: from, end: until || null }, today) : null),
    [data, isPeriodValid, from, until, today],
  );

  const isMatch = (b: BedView): boolean => {
    if (freeSet && !freeSet.has(b.bed.id)) return false;
    if (cap !== "all" && b.room.capacity !== Number(cap)) return false;
    if (status === "all") return true;
    if (status === "debt") return b.hasDebt;
    if (status === "dirty") return b.isDirty;
    if (status === "repair") return b.needsRepair;
    return b.status === status;
  };

  return {
    building, beds, view, status, cap, from, until, period,
    isMatch,
    isFiltered: status !== "all" || cap !== "all" || period !== null,
    setBuilding, setView, setStatus, setCap,
    setPeriod: (pf: string, pt: string) => patch({ pf, pt }),
    clearPeriod: () => patch({ pf: null, pt: null }),
    /** From the building view: show one building's plan. */
    openBuilding: (id: string) => patch({ b: id, v: null }),
  };
}

export type BoardFilters = ReturnType<typeof useBoardFilters>;
