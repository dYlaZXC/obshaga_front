import { describe, expect, it } from "vitest";
import { nowInZone } from "./dates";

describe("nowInZone", () => {
  it("reads the wall clock of the dorm's time zone, not the browser's", () => {
    // 20:30 UTC on 28 Nov is already 29 Nov in Almaty (UTC+5)
    expect(nowInZone("Asia/Almaty", new Date("2026-11-28T20:30:15Z"))).toBe("2026-11-29T01:30:15");
    expect(nowInZone("UTC", new Date("2026-11-28T00:05:00Z"))).toBe("2026-11-28T00:05:00");
  });
});
