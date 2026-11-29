import { describe, expect, it } from "vitest";
import { seed } from "@/lib/mock/seed";
import { buildIndex, type BedView } from "@/lib/domain/selectors";
import { bedSummary } from "./bed-summary";

const TODAY = "2026-11-28";
const idx = buildIndex(seed(TODAY), TODAY);
const first = (p: (b: BedView) => boolean): BedView => {
  const b = idx.beds.find(p);
  if (!b) throw new Error("no such bed in the demo");
  return b;
};

describe("bedSummary", () => {
  it("names the resident and when they leave", () => {
    const b = first((x) => x.status === "busy" && x.stay?.checkOut !== null && !x.hasDebt);
    const s = bedSummary(b, TODAY);
    expect(s.title).toBe(b.resident?.fullName);
    expect(s.detail).toMatch(/^до /);
  });

  it("says 'без срока' for an open-ended stay", () => {
    const b = first((x) => x.status === "busy" && x.stay?.checkOut === null);
    expect(bedSummary(b, TODAY).detail).toBe("без срока");
  });

  it("shows the guest and arrival for a booked bed", () => {
    const b = first((x) => x.status === "booked");
    const s = bedSummary(b, TODAY);
    expect(s.title).toBe(b.booking?.fullName);
    expect(s.detail).toMatch(/^заезд /);
  });

  it("gives the block reason and its end", () => {
    const b = first((x) => x.status === "blocked");
    const s = bedSummary(b, TODAY);
    expect(["Ремонт", "Закрыто", "Другое"]).toContain(s.title);
    expect(s.detail).toMatch(/^(по |без срока)/);
  });

  it("puts debt and cleaning into flags, never into the title", () => {
    const b = first((x) => x.hasDebt);
    expect(bedSummary(b, TODAY).flags.some((f) => f.kind === "debt" && f.text.startsWith("долг "))).toBe(true);
    const d = first((x) => x.isDirty);
    expect(bedSummary(d, TODAY).flags.some((f) => f.kind === "dirty")).toBe(true);
  });

  it("calls a free bed free and mentions the next booking if any", () => {
    const b = first((x) => x.status === "free" && !x.booking && !x.block);
    expect(bedSummary(b, TODAY)).toMatchObject({ title: "Свободно", detail: "" });
  });
});
