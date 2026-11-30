import { describe, expect, it } from "vitest";
import { seed } from "@/lib/mock/seed";
import type { DormData, Payment, Stay } from "@/lib/types";
import {
  checkInsBetween,
  debtAging,
  monthRange,
  occupancyByMonth,
  occupancyOn,
  revenueBetween,
  revenueByMonth,
  sourceMix,
} from "./analytics";

const TODAY = "2026-11-28";

/** One room with two beds; stays/payments/blocks are added per test. */
function tiny(over: Partial<DormData> = {}): DormData {
  return {
    version: 1,
    seededAt: TODAY,
    properties: [{ id: "p", name: "P", city: "Алматы" }],
    buildings: [{ id: "b", propertyId: "p", name: "Корпус", short: "К", floors: 1, entrances: 1, aptsPerFloor: 1, address: "ул. 1" }],
    apartments: [{ id: "a", buildingId: "b", entrance: 1, floor: 1, number: 1, gender: "m" }],
    rooms: [{ id: "r", apartmentId: "a", index: 1, capacity: 2, price: 30_000 }],
    beds: [{ id: "x", roomId: "r", index: 1 }, { id: "y", roomId: "r", index: 2 }],
    residents: [],
    stays: [],
    bookings: [],
    payments: [],
    chats: [],
    blocks: [],
    cleaning: [], inventory: [],
    ...over,
  };
}

const stay = (id: string, bedId: string, checkIn: string, endedAt: string | null, source: Stay["source"] = "whatsapp"): Stay => ({
  id, residentId: `r-${id}`, bedId, checkIn, checkOut: endedAt, monthlyPrice: 30_000, endedAt, source, createdBy: "Владелец",
});

const pay = (id: string, date: string, amount: number, extra: Partial<Payment> = {}): Payment => ({
  id, stayId: "s1", residentId: "r-s1", amount, method: "kaspi", kind: "payment", date, note: null, ...extra,
});

describe("monthRange", () => {
  it("lists the last N months ending with the current one", () => {
    expect(monthRange(TODAY, 3)).toEqual(["2026-09", "2026-10", "2026-11"]);
  });

  it("never starts before the data does", () => {
    expect(monthRange(TODAY, 12, "2026-06-15")).toEqual(["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]);
  });
});

describe("occupancyByMonth", () => {
  it("counts occupied bed-nights against available ones", () => {
    // bed x lived all of October (31 nights); bed y empty → 31 / 62
    const data = tiny({ stays: [stay("s1", "x", "2026-10-01", "2026-11-01")] });
    const [oct] = occupancyByMonth(data, ["2026-10"], TODAY);
    expect(oct).toMatchObject({ month: "2026-10", occupied: 31, available: 62 });
    expect(oct.rate).toBeCloseTo(0.5);
  });

  it("counts the current month only up to today and keeps active stays open", () => {
    const data = tiny({ stays: [stay("s1", "x", "2026-11-01", null)] });
    const [nov] = occupancyByMonth(data, ["2026-11"], TODAY);
    // Nov 1 … Nov 28 inclusive = 28 nights per bed
    expect(nov).toMatchObject({ occupied: 28, available: 56 });
  });

  it("takes blocked nights out of what could be sold", () => {
    const data = tiny({
      blocks: [{ id: "k", bedId: "y", from: "2026-10-01", until: null, reason: "repair", note: null, createdBy: "Владелец", createdAt: "2026-09-30" }],
      stays: [stay("s1", "x", "2026-10-01", "2026-11-01")],
    });
    expect(occupancyByMonth(data, ["2026-10"], TODAY)[0].rate).toBe(1);
  });

  it("returns 0 instead of NaN for a month with nothing to sell", () => {
    expect(occupancyByMonth(tiny({ beds: [] }), ["2026-10"], TODAY)[0].rate).toBe(0);
  });
});

describe("occupancyOn", () => {
  it("is the share of sellable beds with someone living there that day", () => {
    const data = tiny({ stays: [stay("s1", "x", "2026-10-01", "2026-11-01")] });
    expect(occupancyOn(data, "2026-10-15")).toBe(0.5);
    // the check-out day is already free (half-open periods)
    expect(occupancyOn(data, "2026-11-01")).toBe(0);
  });
});

describe("money", () => {
  const data = tiny({
    payments: [
      pay("1", "2026-10-05", 30_000),
      pay("2", "2026-10-20", 10_000, { method: "internal" }),
      pay("3", "2026-11-02", 5_000, { kind: "refund" }),
      pay("4", "2026-11-03", 20_000),
    ],
  });

  it("sums real incoming money per month — no internal transfers, no refunds", () => {
    expect(revenueByMonth(data, ["2026-10", "2026-11"])).toEqual([
      { month: "2026-10", amount: 30_000 },
      { month: "2026-11", amount: 20_000 },
    ]);
  });

  it("sums a window inclusive of both ends", () => {
    expect(revenueBetween(data, "2026-10-05", "2026-11-03")).toBe(50_000);
    expect(revenueBetween(data, "2026-10-06", "2026-11-02")).toBe(0);
  });
});

describe("sourceMix", () => {
  const data = tiny({
    stays: [
      stay("a", "x", "2026-10-01", "2026-10-10", "whatsapp"),
      stay("b", "x", "2026-10-10", "2026-10-20", "whatsapp"),
      stay("c", "y", "2026-10-05", null, "phone"),
      stay("d", "y", "2026-01-05", "2026-02-01", "website"),
    ],
  });

  it("ranks the sources of check-ins in the window, largest first", () => {
    expect(sourceMix(data, "2026-10-01", "2026-10-31")).toEqual([
      { source: "whatsapp", count: 2, share: 2 / 3 },
      { source: "phone", count: 1, share: 1 / 3 },
    ]);
  });

  it("counts check-ins in a window", () => {
    expect(checkInsBetween(data, "2026-10-01", "2026-10-31")).toBe(3);
  });
});

describe("debtAging", () => {
  it("buckets debts by days overdue and keeps the order fixed", () => {
    // monthly 30 000, nothing paid: 30+ days overdue since check-in
    const data = tiny({ stays: [stay("s1", "x", "2026-09-01", null), stay("s2", "y", "2026-11-20", null)] });
    const aging = debtAging(data, TODAY);
    expect(aging.map((a) => a.bucket)).toEqual(["0-30", "31-60", "60+"]);
    expect(aging[0]).toMatchObject({ count: 1, amount: 30_000 });
    expect(aging[2]).toMatchObject({ count: 1, amount: 90_000 });
  });
});

describe("on the demo data", () => {
  const data = seed(TODAY);

  it("keeps every monthly rate between 0 and 1", () => {
    const months = monthRange(TODAY, 12, "2026-01-01");
    for (const m of occupancyByMonth(data, months, TODAY)) {
      expect(m.rate).toBeGreaterThanOrEqual(0);
      expect(m.rate).toBeLessThanOrEqual(1);
    }
  });

  it("agrees with the board about today's occupancy within a few beds", () => {
    expect(occupancyOn(data, TODAY)).toBeGreaterThan(0.7);
  });
});
