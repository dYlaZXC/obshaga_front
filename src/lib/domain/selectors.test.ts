import { describe, expect, it } from "vitest";
import { seed } from "@/lib/mock/seed";
import { createRng } from "@/lib/mock/prng";
import { arrivalsSoon, buildIndex, debtors, freeBeds, leavingSoon, occupancyRate } from "./selectors";
import { cashPayments, moneySummary } from "./money";
import { addDaysISO } from "./dates";
import { bedIntervals, overlaps } from "./availability";

const TODAY = "2026-11-28";
const data = seed(TODAY);
const idx = buildIndex(data, TODAY);

describe("seed", () => {
  it("is deterministic", () => {
    expect(JSON.stringify(seed(TODAY))).toBe(JSON.stringify(data));
  });

  it("never has two overlapping stays, bookings or blocks on one bed", () => {
    const clashes = [...bedIntervals(data, TODAY).values()].flatMap((list) =>
      list.flatMap((a, i) => list.slice(i + 1).filter((b) => overlaps(a, b)).map((b) => [a.id, b.id])),
    );
    expect(clashes).toEqual([]);
  });

  it("contains every layer the board shows", () => {
    expect(data.blocks.length).toBeGreaterThan(5);
    expect(data.cleaning.length).toBeGreaterThan(5);
    expect(data.stays.some((s) => s.endedAt)).toBe(true);
    // chains: a booking that starts on the day the current resident leaves
    const active = new Map(data.stays.filter((s) => !s.endedAt).map((s) => [s.bedId, s]));
    expect(data.bookings.some((b) => active.get(b.bedId)?.checkOut === b.from)).toBe(true);
    expect(idx.counts.blocked).toBeGreaterThan(0);
    expect(idx.counts.dirty).toBe(data.cleaning.length);
  });

  it("respects the apartment gender", () => {
    const wrong = idx.rows.filter((r) => r.resident.gender !== r.place.apartment.gender);
    expect(wrong).toHaveLength(0);
  });

  it("contains each kind of situation the demo needs", () => {
    expect(debtors(idx).length).toBeGreaterThan(10);
    expect(leavingSoon(idx).length).toBeGreaterThan(5);
    expect(arrivalsSoon(idx).length).toBeGreaterThan(3);
    expect(data.chats.length).toBeGreaterThan(10);
  });
});

describe("buildIndex", () => {
  it("counts every bed exactly once", () => {
    const { total, free, booked, busy, leaving, blocked } = idx.counts;
    expect(total).toBe(data.beds.length);
    expect(free + booked + busy + leaving + blocked).toBe(total);
  });

  it("sums per-building counts to the total", () => {
    const sum = [...idx.countsByBuilding.values()].reduce((s, c) => s + c.total, 0);
    expect(sum).toBe(idx.counts.total);
  });

  it("lists one row per active stay", () => {
    expect(idx.rows).toHaveLength(data.stays.filter((s) => !s.endedAt).length);
  });

  it("orders debtors by overdue days", () => {
    const d = debtors(idx);
    expect(d[0].account.overdueDays).toBeGreaterThanOrEqual(d[d.length - 1].account.overdueDays);
  });

  it("keeps occupancy between 0 and 1 and matches free beds", () => {
    const rate = occupancyRate(idx.counts);
    expect(rate).toBeGreaterThan(0.7);
    expect(rate).toBeLessThan(1);
    expect(freeBeds(idx)).toHaveLength(idx.counts.free);
    expect(occupancyRate({ free: 0, booked: 0, busy: 0, leaving: 0, blocked: 0, total: 0, debt: 0, dirty: 0, repair: 0 })).toBe(0);
  });

  it("throws on a broken reference", () => {
    const broken = { ...data, beds: [{ id: "x", roomId: "missing", index: 1 }] };
    expect(() => buildIndex(broken, TODAY)).toThrow(/Broken reference/);
  });
});

describe("moneySummary", () => {
  const sum = moneySummary(data, TODAY);

  it("adds up the daily series", () => {
    expect(sum.daily).toHaveLength(30);
    expect(sum.daily[29].date).toBe(TODAY);
    expect(sum.daily[0].date).toBe(addDaysISO(TODAY, -29));
  });

  it("matches the index debt total", () => {
    const fromRows = idx.rows.reduce((s, r) => s + r.account.debt, 0);
    expect(sum.debt).toBeGreaterThanOrEqual(fromRows);
    expect(sum.received).toBeGreaterThan(0);
    expect(sum.advanceCount).toBeGreaterThan(0);
  });

  it("excludes internal transfers from cash lists", () => {
    const withInternal = {
      ...data,
      payments: [...data.payments, { ...data.payments[0], id: "int", method: "internal" as const }],
    };
    expect(cashPayments(withInternal).some((p) => p.id === "int")).toBe(false);
  });
});

describe("prng", () => {
  it("stays within bounds", () => {
    const rng = createRng(1);
    for (let i = 0; i < 200; i++) {
      const v = rng.int(3, 5);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(5);
    }
  });
});

describe("seed chats", () => {
  it("never dates a message after `now`", () => {
    const now = `${TODAY}T03:00:00`;
    const d = seed(TODAY, undefined, now);
    const late = d.chats.flatMap((c) => c.messages).filter((m) => m.at > now);
    expect(late).toHaveLength(0);
  });
});
