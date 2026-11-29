import { describe, expect, it } from "vitest";
import { buildIndex, type BedView } from "@/lib/domain/selectors";
import { seed } from "@/lib/mock/seed";
import { apartmentStats, shortName } from "./apartment-stats";

const TODAY = "2026-11-28";
const idx = buildIndex(seed(TODAY), TODAY);
const byApt = new Map<string, BedView[]>();
for (const b of idx.beds) byApt.set(b.apartment.id, [...(byApt.get(b.apartment.id) ?? []), b]);
const apartments = [...byApt.values()];
const find = (p: (beds: BedView[]) => boolean) => {
  const beds = apartments.find(p);
  if (!beds) throw new Error("no such apartment in the demo");
  return beds;
};

describe("apartmentStats", () => {
  it("adds up to the apartment's beds", () => {
    for (const beds of apartments.slice(0, 40)) {
      const s = apartmentStats(beds, TODAY);
      expect(s.total).toBe(beds.length);
      expect(s.rooms.reduce((n, r) => n + r.beds.length, 0)).toBe(beds.length);
      expect(s.free).toBe(s.rooms.reduce((n, r) => n + r.free, 0));
      expect(s.paid + s.debtors).toBe(s.living);
    }
  });

  it("sums what debtors owe", () => {
    const beds = find((bs) => bs.some((b) => b.hasDebt));
    const s = apartmentStats(beds, TODAY);
    const owed = beds.filter((b) => b.hasDebt).reduce((n, b) => n + (b.account?.debt ?? 0), 0);
    expect(s.debtors).toBeGreaterThan(0);
    expect(s.debt).toBe(owed);
  });

  it("finds the nearest check-out from today on", () => {
    const beds = find((bs) => bs.filter((b) => b.stay?.checkOut && b.stay.checkOut >= TODAY).length > 1);
    const dates = beds.flatMap((b) => (b.stay?.checkOut && b.stay.checkOut >= TODAY ? [b.stay.checkOut] : [])).sort();
    expect(apartmentStats(beds, TODAY).nextOut?.date).toBe(dates[0]);
  });

  it("finds the nearest booked arrival, or none", () => {
    const booked = find((bs) => bs.some((b) => b.booking));
    expect(apartmentStats(booked, TODAY).nextIn).not.toBeNull();
    const none = find((bs) => bs.every((b) => !b.booking));
    expect(apartmentStats(none, TODAY).nextIn).toBeNull();
  });
});

describe("shortName", () => {
  it("keeps the surname and the first initial", () => {
    expect(shortName("Мусин Серик")).toBe("Мусин С.");
    expect(shortName("Мусин Серик Ерланович")).toBe("Мусин С.");
    expect(shortName("Мусин")).toBe("Мусин");
  });
});
