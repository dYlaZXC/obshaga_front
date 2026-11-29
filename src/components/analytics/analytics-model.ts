import {
  checkInsBetween,
  dataStart,
  debtAging,
  monthRange,
  occupancyByMonth,
  occupancyOn,
  revenueBetween,
  revenueByMonth,
  sourceMix,
  type Month,
} from "@/lib/domain/analytics";
import { addDaysISO } from "@/lib/domain/dates";
import { scopeToProperties } from "@/lib/domain/scope";
import type { DormData, ISODate, Property } from "@/lib/types";
import { MAX_SERIES, OTHER_COLOR, SERIES_COLORS, type Series } from "./chart-kit";

/** KPI window: the last 30 days against the 30 before them. */
const WINDOW_DAYS = 30;

interface Group {
  id: string;
  name: string;
  color: string;
  data: DormData;
}

/**
 * One series per property, in organisation order, so a property keeps its
 * colour across charts and period changes. Past MAX_SERIES the tail folds
 * into "Остальные" — never a generated hue.
 */
function groupsFor(full: DormData, allowed: readonly Property[]): Group[] {
  const order = new Map(full.properties.map((p, i) => [p.id, i]));
  const sorted = [...allowed].sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  const head = sorted.length > MAX_SERIES ? sorted.slice(0, MAX_SERIES - 1) : sorted;
  const tail = sorted.slice(head.length);
  const groups: Group[] = head.map((p, i) => ({ id: p.id, name: p.name, color: SERIES_COLORS[i], data: scopeToProperties(full, [p.id]) }));
  if (tail.length) groups.push({ id: "other", name: "Остальные", color: OTHER_COLOR, data: scopeToProperties(full, tail.map((p) => p.id)) });
  return groups;
}

export interface Kpi {
  now: number;
  prev: number;
}

export interface AnalyticsModel {
  months: Month[];
  occupancy: Series[];
  revenue: Series[];
  kpi: { occupancy: Kpi; revenue: Kpi; checkIns: Kpi; debt: number; debtors: number };
  sources: ReturnType<typeof sourceMix>;
  aging: ReturnType<typeof debtAging>;
}

export function buildAnalytics(full: DormData, allowed: readonly Property[], today: ISODate, periodMonths: number): AnalyticsModel {
  const groups = groupsFor(full, allowed);
  const all = scopeToProperties(full, allowed.map((p) => p.id));
  const months = monthRange(today, periodMonths, dataStart(all));
  const periodFrom = `${months[0] ?? today.slice(0, 7)}-01`;

  const from = addDaysISO(today, -(WINDOW_DAYS - 1));
  const prevTo = addDaysISO(from, -1);
  const prevFrom = addDaysISO(prevTo, -(WINDOW_DAYS - 1));
  const aging = debtAging(all, today);

  return {
    months,
    occupancy: groups.map((g) => ({ id: g.id, name: g.name, color: g.color, values: occupancyByMonth(g.data, months, today).map((m) => m.rate) })),
    revenue: groups.map((g) => ({ id: g.id, name: g.name, color: g.color, values: revenueByMonth(g.data, months).map((m) => m.amount) })),
    kpi: {
      occupancy: { now: occupancyOn(all, today), prev: occupancyOn(all, addDaysISO(today, -WINDOW_DAYS)) },
      revenue: { now: revenueBetween(all, from, today), prev: revenueBetween(all, prevFrom, prevTo) },
      checkIns: { now: checkInsBetween(all, from, today), prev: checkInsBetween(all, prevFrom, prevTo) },
      debt: aging.reduce((s, a) => s + a.amount, 0),
      debtors: aging.reduce((s, a) => s + a.count, 0),
    },
    sources: sourceMix(all, periodFrom, today),
    aging,
  };
}
