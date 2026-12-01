import { describe, expect, it } from "vitest";
import { advance, countMatching, isMatch, prng, sampleBuilding, withBed, type SampleApartment, type SampleBed } from "./sample";

const bed = (over: Partial<SampleBed> = {}): SampleBed => ({
  status: "busy", hasDebt: false, isDirty: false, resident: "Ахметов Д.", note: "Оплачено до 14-го", price: 45_000, ...over,
});
const apt = (beds: SampleBed[], over: Partial<SampleApartment> = {}): SampleApartment => ({
  number: 7, floor: 3, gender: "М", needsRepair: false, rooms: [beds], ...over,
});

describe("sampleBuilding", () => {
  it("is the same for the same seed, so the server and the browser draw one first frame", () => {
    expect(sampleBuilding(4, 3, 7)).toEqual(sampleBuilding(4, 3, 7));
  });

  it("lists floors top first, numbered from the second floor, apartments numbered across floors", () => {
    const b = sampleBuilding(4, 3, 1);
    expect(b.map((row) => row[0].floor)).toEqual([5, 4, 3, 2]);
    expect(b[3].map((a) => a.number)).toEqual([1, 2, 3]);
    expect(b[0].map((a) => a.number)).toEqual([10, 11, 12]);
  });

  it("puts someone in every lived-in or booked bed and nobody in a free one", () => {
    const beds = sampleBuilding(6, 4, 3).flat().flatMap((a) => a.rooms.flat());
    for (const b of beds) {
      expect(b.resident === null).toBe(b.status === "free" || b.status === "blocked");
      expect(b.note.length).toBeGreaterThan(0);
      if (b.hasDebt) expect(["busy", "leaving"]).toContain(b.status);
      if (b.isDirty) expect(b.status).toBe("free");
    }
    expect(new Set(beds.map((b) => b.status)).size).toBe(5);
  });
});

describe("isMatch / countMatching", () => {
  it("matches occupancy by status and the markers by their flag", () => {
    expect(isMatch(bed({ status: "free" }), apt([]), "free")).toBe(true);
    expect(isMatch(bed({ hasDebt: true }), apt([]), "debt")).toBe(true);
    expect(isMatch(bed({ status: "free", isDirty: true }), apt([]), "dirty")).toBe(true);
    expect(isMatch(bed(), apt([], { needsRepair: true }), "repair")).toBe(true);
    expect(isMatch(bed(), apt([]), "all")).toBe(true);
    expect(isMatch(bed(), apt([]), "free")).toBe(false);
  });

  it("counts beds that match across the building", () => {
    const building = [[apt([bed({ status: "free" }), bed(), bed({ hasDebt: true })]), apt([bed({ status: "free" })], { needsRepair: true })]];
    expect(countMatching(building, "free")).toBe(2);
    expect(countMatching(building, "debt")).toBe(1);
    expect(countMatching(building, "repair")).toBe(1);
    expect(countMatching(building, "all")).toBe(4);
  });
});

describe("advance: one step of an administrator's day", () => {
  it("books a free bed, settles a booked guest in, and frees a bed after the departure", () => {
    const booked = advance(bed({ status: "free", resident: null }), 7, "Касымов Р.", 0.1);
    expect(booked?.bed).toMatchObject({ status: "booked", resident: "Касымов Р." });
    expect(booked?.event.title).toBe("Новая бронь");

    expect(advance(bed({ status: "booked" }), 7, "Касымов Р.", 0.1)?.bed.status).toBe("busy");

    const left = advance(bed({ status: "leaving" }), 7, "Касымов Р.", 0.1);
    expect(left?.bed).toMatchObject({ status: "free", resident: null, isDirty: true });
  });

  it("pays off a debt before anything else", () => {
    const paid = advance(bed({ hasDebt: true }), 7, "Касымов Р.", 0.9);
    expect(paid?.bed.hasDebt).toBe(false);
    expect(paid?.event.tone).toBe("free");
  });

  it("cleans a vacated bed and leaves a blocked one alone", () => {
    expect(advance(bed({ status: "free", resident: null, isDirty: true }), 7, "x", 0.1)?.bed.isDirty).toBe(false);
    expect(advance(bed({ status: "blocked", resident: null }), 7, "x", 0.1)).toBeNull();
  });

  it("mostly records a lived-in bed's monthly payment, sometimes a departure or an overdue one", () => {
    const paid = advance(bed(), 7, "x", 0.2);
    expect(paid?.bed).toMatchObject({ status: "busy", hasDebt: false, resident: "Ахметов Д." });
    expect(paid?.event.kind).toBe("payment");
    expect(advance(bed(), 7, "x", 0.8)?.bed.status).toBe("leaving");
    expect(advance(bed(), 7, "x", 0.95)?.bed.hasDebt).toBe(true);
  });

  it("keeps the building looking like a real dorm after a long run of the day", () => {
    let building = sampleBuilding(5, 4, 11);
    const rnd = prng(99);
    const roll = (n: number) => Math.floor(rnd() * n);
    for (let i = 0; i < 3000; i++) {
      const f = roll(building.length);
      const a = roll(building[f].length);
      const apt = building[f][a];
      const r = roll(apt.rooms.length);
      const b = roll(apt.rooms[r].length);
      const step = advance(apt.rooms[r][b], apt.number, "x", rnd());
      if (step) building = withBed(building, f, a, r, b, step.bed);
    }
    const total = countMatching(building, "all");
    const busy = building.flat().flatMap((x) => x.rooms.flat()).filter((x) => x.status === "busy").length;
    expect(busy / total).toBeGreaterThan(0.6);
    expect(countMatching(building, "debt") / total).toBeLessThan(0.1);
    expect(countMatching(building, "leaving") / total).toBeLessThan(0.1);
    expect(countMatching(building, "dirty") / total).toBeLessThan(0.1);
  });
});
