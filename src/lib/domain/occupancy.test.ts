import { describe, expect, it } from "vitest";
import { bedStatus, BOOKED_WINDOW_DAYS, LEAVING_WINDOW_DAYS } from "./occupancy";

const today = "2026-11-28";
const none = { stay: null, nextBooking: null, block: null, today };

describe("bedStatus (occupancy layer only)", () => {
  it("is free with nothing on the bed", () => {
    expect(bedStatus(none)).toBe("free");
  });

  it("is booked when a booking covers today or starts within the window", () => {
    expect(BOOKED_WINDOW_DAYS).toBe(7);
    expect(bedStatus({ ...none, nextBooking: { from: "2026-12-01" } })).toBe("booked");
    expect(bedStatus({ ...none, nextBooking: { from: "2026-11-20" } })).toBe("booked");
  });

  it("stays free when the next booking is far away", () => {
    expect(bedStatus({ ...none, nextBooking: { from: "2027-01-15" } })).toBe("free");
  });

  it("is blocked by a block covering today", () => {
    expect(bedStatus({ ...none, block: { from: "2026-11-20", until: "2026-12-05" } })).toBe("blocked");
  });

  it("ignores a block that has not started yet", () => {
    expect(bedStatus({ ...none, block: { from: "2026-12-20", until: null } })).toBe("free");
  });

  it("is busy for an active stay and leaving inside the window", () => {
    expect(LEAVING_WINDOW_DAYS).toBe(7);
    expect(bedStatus({ ...none, stay: { checkOut: null } })).toBe("busy");
    expect(bedStatus({ ...none, stay: { checkOut: "2026-12-05" } })).toBe("leaving");
    expect(bedStatus({ ...none, stay: { checkOut: "2027-01-10" } })).toBe("busy");
  });

  it("lets a stay win over a block on the same bed", () => {
    expect(bedStatus({ ...none, stay: { checkOut: null }, block: { from: today, until: null } })).toBe("busy");
  });
});
