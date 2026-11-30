import { describe, expect, it } from "vitest";
import type { DormData } from "@/lib/types";
import { applyPatch } from "./patch";

const empty = (): DormData => ({
  version: 0, seededAt: "2026-11-29", properties: [], buildings: [], apartments: [], rooms: [], beds: [],
  residents: [], stays: [], bookings: [], payments: [], chats: [], blocks: [], cleaning: [], inventory: [],
});

const stay = (id: string, checkOut: string | null = null) => ({
  id, residentId: "r1", bedId: "1", checkIn: "2026-11-01", checkOut, monthlyPrice: 90000, endedAt: null, source: "phone" as const, createdBy: "А",
});

describe("applyPatch", () => {
  it("replaces records by id and appends new ones, keeping the order", () => {
    const data = { ...empty(), stays: [stay("a"), stay("b")] };
    const next = applyPatch(data, { upsert: { stays: [stay("b", "2027-01-01"), stay("c")] }, remove: {} });
    expect(next.stays.map((s) => [s.id, s.checkOut])).toEqual([["a", null], ["b", "2027-01-01"], ["c", null]]);
    expect(data.stays).toHaveLength(2);
  });

  it("removes cleaning marks by bed and chats by resident", () => {
    const data = {
      ...empty(),
      cleaning: [{ bedId: "7", since: "2026-11-29T10:00:00", by: "А" }],
      chats: [{ residentId: "r1", unread: 2, messages: [] }],
    };
    const next = applyPatch(data, { upsert: { chats: [{ residentId: "r1", unread: 0, messages: [] }] }, remove: { cleaning: ["7"] } });
    expect(next.cleaning).toEqual([]);
    expect(next.chats).toEqual([{ residentId: "r1", unread: 0, messages: [] }]);
  });

  it("leaves untouched collections as the same arrays and ignores unknown kinds", () => {
    const data = empty();
    const next = applyPatch(data, { upsert: { nonsense: [{ id: "x" }] } as never, remove: {} });
    expect(next.stays).toBe(data.stays);
    expect(next).not.toHaveProperty("nonsense");
  });
});
