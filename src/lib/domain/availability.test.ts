import { describe, expect, it } from "vitest";
import type { Block, Booking, DormData, Stay } from "@/lib/types";
import { bedIntervals, conflictsFor, describeConflict, freeForPeriod, overlaps } from "./availability";

const TODAY = "2026-11-28";

const stay = (over: Partial<Stay>): Stay => ({
  id: "s1", residentId: "r1", bedId: "b1", checkIn: "2026-10-01", checkOut: null, monthlyPrice: 1,
  endedAt: null, source: "walk_in", createdBy: "test", ...over,
});
const booking = (over: Partial<Booking>): Booking => ({
  id: "k1", bedId: "b1", fullName: "Иванова Анна", phone: "+7 701 000 00 00", gender: "f", from: "2026-12-10",
  until: "2027-01-10", monthlyPrice: 1, source: "whatsapp", createdBy: "test", createdAt: TODAY, ...over,
});
const block = (over: Partial<Block>): Block => ({
  id: "x1", bedId: "b1", from: "2026-11-20", until: "2026-12-05", reason: "repair", note: null,
  createdBy: "test", createdAt: TODAY, ...over,
});

function data(over: Partial<DormData>): DormData {
  return {
    version: 2, seededAt: TODAY, properties: [], buildings: [], apartments: [], rooms: [], beds: [], residents: [{ id: "r1", fullName: "Петров Иван", phone: "", iin: null, gender: "m", createdAt: TODAY }],
    stays: [], bookings: [], payments: [], chats: [], blocks: [], cleaning: [], inventory: [], ...over,
  };
}

describe("overlaps (half-open periods)", () => {
  it("treats the end date as free: back-to-back periods do not overlap", () => {
    expect(overlaps({ start: "2026-12-01", end: "2026-12-10" }, { start: "2026-12-10", end: null })).toBe(false);
  });

  it("detects a real overlap and open-ended periods", () => {
    expect(overlaps({ start: "2026-12-01", end: "2026-12-10" }, { start: "2026-12-09", end: "2026-12-20" })).toBe(true);
    expect(overlaps({ start: "2026-12-01", end: null }, { start: "2030-01-01", end: "2030-02-01" })).toBe(true);
  });
});

describe("bedIntervals", () => {
  it("uses endedAt for ended stays and check-out for active ones", () => {
    const d = data({ stays: [stay({ id: "a", endedAt: "2026-11-01", checkOut: "2026-11-01" }), stay({ id: "b", checkIn: "2026-11-02", checkOut: "2026-12-15" })] });
    const iv = bedIntervals(d, TODAY).get("b1")!;
    expect(iv.map((i) => [i.id, i.end])).toEqual([["a", "2026-11-01"], ["b", "2026-12-15"]]);
  });

  it("keeps an overdue unprocessed stay occupying the bed until today has passed", () => {
    const d = data({ stays: [stay({ checkOut: "2026-11-20" })] });
    expect(bedIntervals(d, TODAY).get("b1")![0].end).toBe("2026-11-29");
  });
});

describe("conflictsFor", () => {
  const d = data({
    stays: [stay({ checkOut: "2026-12-01" })],
    bookings: [booking({})],
    blocks: [block({ bedId: "b2" })],
  });

  it("finds nothing in a gap between stay and booking", () => {
    expect(conflictsFor(d, "b1", { start: "2026-12-01", end: "2026-12-10" }, TODAY)).toHaveLength(0);
  });

  it("reports every interval the period touches", () => {
    const c = conflictsFor(d, "b1", { start: "2026-11-30", end: "2026-12-11" }, TODAY);
    expect(c.map((i) => i.kind)).toEqual(["stay", "booking"]);
  });

  it("can ignore the record being edited", () => {
    expect(conflictsFor(d, "b1", { start: "2026-12-10", end: null }, TODAY, { bookingId: "k1" })).toHaveLength(0);
  });

  it("sees blocks", () => {
    expect(conflictsFor(d, "b2", { start: "2026-12-01", end: "2026-12-02" }, TODAY)[0].kind).toBe("block");
  });

  it("describes a conflict in words", () => {
    const [c] = conflictsFor(d, "b1", { start: "2026-12-12", end: null }, TODAY);
    expect(describeConflict(c, d)).toMatch(/бронь.*Иванова Анна/i);
  });
});

describe("freeForPeriod", () => {
  it("lists only beds free for the whole period", () => {
    const d = data({ beds: [{ id: "b1", roomId: "r", index: 1 }, { id: "b2", roomId: "r", index: 2 }, { id: "b3", roomId: "r", index: 3 }], stays: [stay({ checkOut: "2026-12-01" })], blocks: [block({ bedId: "b2" })] });
    expect([...freeForPeriod(d, { start: "2026-11-29", end: "2026-12-03" }, TODAY)]).toEqual(["b3"]);
    expect([...freeForPeriod(d, { start: "2026-12-05", end: "2026-12-20" }, TODAY)].sort()).toEqual(["b1", "b2", "b3"]);
  });
});

describe("review: degenerate intervals", () => {
  it("skips a zero-length stay (checked in and out the same day)", () => {
    const d = data({ stays: [stay({ checkIn: TODAY, checkOut: TODAY, endedAt: TODAY })] });
    expect(bedIntervals(d, TODAY).get("b1") ?? []).toHaveLength(0);
  });
});
