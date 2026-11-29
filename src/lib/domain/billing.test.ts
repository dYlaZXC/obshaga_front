import { describe, expect, it } from "vitest";
import type { Payment, Stay } from "@/lib/types";
import { computeAccount, paymentSchedule } from "./billing";

const stay = (over: Partial<Stay> = {}): Stay => ({
  id: "s1",
  residentId: "r1",
  bedId: "b1",
  checkIn: "2026-09-10",
  checkOut: null,
  monthlyPrice: 45_000,
  endedAt: null,
  source: "walk_in",
  createdBy: "test",
  ...over,
});

const pay = (amount: number, over: Partial<Payment> = {}): Payment => ({
  id: `p${amount}${over.date ?? ""}`,
  stayId: "s1",
  residentId: "r1",
  amount,
  method: "kaspi",
  kind: "payment",
  date: "2026-09-10",
  note: null,
  ...over,
});

describe("computeAccount", () => {
  it("charges one full month on the check-in day", () => {
    const acc = computeAccount(stay(), [], "2026-09-10");
    expect(acc.due).toBe(45_000);
    expect(acc.debt).toBe(45_000);
    expect(acc.paidUntil).toBe("2026-09-10");
  });

  it("counts every started month as due", () => {
    // periods start 09-10, 10-10, 11-10 → three are due on 11-28
    const acc = computeAccount(stay(), [], "2026-11-28");
    expect(acc.periodsDue).toBe(3);
    expect(acc.due).toBe(135_000);
  });

  it("moves paidUntil by whole paid months and keeps the remainder", () => {
    const acc = computeAccount(stay(), [pay(100_000)], "2026-10-01");
    expect(acc.paid).toBe(100_000);
    expect(acc.paidUntil).toBe("2026-11-10");
    expect(acc.debt).toBe(0);
    expect(acc.advance).toBe(55_000);
  });

  it("reports debt and overdue days when payments fall behind", () => {
    const acc = computeAccount(stay(), [pay(45_000)], "2026-10-20");
    expect(acc.debt).toBe(45_000);
    expect(acc.paidUntil).toBe("2026-10-10");
    expect(acc.overdueDays).toBe(10);
  });

  it("subtracts refunds from the paid total", () => {
    const acc = computeAccount(
      stay(),
      [pay(90_000), pay(45_000, { kind: "refund", date: "2026-09-20" })],
      "2026-09-20",
    );
    expect(acc.paid).toBe(45_000);
    expect(acc.advance).toBe(0);
  });

  it("does not charge months that start after a planned check-out", () => {
    const acc = computeAccount(stay({ checkOut: "2026-10-05" }), [], "2026-11-28");
    expect(acc.periodsDue).toBe(1);
  });

  it("stops charging once the stay has ended", () => {
    const acc = computeAccount(stay({ endedAt: "2026-10-15" }), [], "2026-12-20");
    expect(acc.periodsDue).toBe(2);
  });

  it("gives the next payment date as the start of the next unpaid month", () => {
    const acc = computeAccount(stay(), [pay(45_000)], "2026-09-15");
    expect(acc.nextDueDate).toBe("2026-10-10");
  });

  it("returns zeroes for a stay that starts in the future", () => {
    const acc = computeAccount(stay({ checkIn: "2026-12-01" }), [], "2026-11-28");
    expect(acc.due).toBe(0);
    expect(acc.debt).toBe(0);
    expect(acc.overdueDays).toBe(0);
  });

  it("only uses payments that belong to the stay", () => {
    const acc = computeAccount(stay(), [pay(45_000, { stayId: "other" })], "2026-09-10");
    expect(acc.paid).toBe(0);
  });
});

describe("paymentSchedule", () => {
  it("marks paid, partial, due and upcoming months", () => {
    const rows = paymentSchedule(stay(), [pay(45_000 + 20_000)], "2026-11-28", 1);
    expect(rows.map((r) => r.status)).toEqual(["paid", "partial", "due", "upcoming"]);
    expect(rows[1].covered).toBe(20_000);
  });

  it("shows prepaid future months as paid", () => {
    const rows = paymentSchedule(stay(), [pay(135_000)], "2026-09-12", 2);
    expect(rows.map((r) => r.status)).toEqual(["paid", "paid", "paid"]);
  });

  it("stops at the planned check-out", () => {
    const rows = paymentSchedule(stay({ checkOut: "2026-10-20" }), [], "2026-09-12", 6);
    expect(rows).toHaveLength(2);
  });
});

describe("dates", () => {
  it("nowLocalISO shares its date with todayISO", async () => {
    const { nowLocalISO, todayISO } = await import("./dates");
    expect(nowLocalISO().slice(0, 10)).toBe(todayISO());
    expect(nowLocalISO()).not.toMatch(/Z$/);
  });
});
