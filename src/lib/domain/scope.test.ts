import { describe, expect, it } from "vitest";
import { seed } from "@/lib/mock/seed";
import { allowedProperties, resolveScope, scopeData, scopeToProperties } from "./scope";
import { buildIndex } from "./selectors";

const TODAY = "2026-11-28";
const data = seed(TODAY);

describe("demo properties", () => {
  it("has a two-building dorm, a one-building dorm and a many-building campus", () => {
    const count = (pid: string) => data.buildings.filter((b) => b.propertyId === pid).length;
    expect(data.properties.map((p) => count(p.id))).toEqual([2, 1, 7]);
  });
});

describe("scopeData", () => {
  const [sat, abai, campus] = data.properties;
  const scoped = scopeData(data, sat.id);

  it("keeps only the property's buildings and everything that hangs off them", () => {
    expect(scoped.buildings.every((b) => b.propertyId === sat.id)).toBe(true);
    const beds = new Set(scoped.beds.map((b) => b.id));
    expect(scoped.stays.every((s) => beds.has(s.bedId))).toBe(true);
    expect(scoped.bookings.every((b) => beds.has(b.bedId))).toBe(true);
    expect(scoped.blocks.every((b) => beds.has(b.bedId))).toBe(true);
    expect(scoped.cleaning.every((c) => beds.has(c.bedId))).toBe(true);
    const stays = new Set(scoped.stays.map((s) => s.id));
    expect(scoped.payments.every((p) => stays.has(p.stayId))).toBe(true);
  });

  it("splits the data without losing or duplicating anything", () => {
    const others = [abai, campus].map((p) => scopeData(data, p.id));
    const sum = (k: "beds" | "stays" | "payments") => scoped[k].length + others.reduce((n, o) => n + o[k].length, 0);
    expect(sum("beds")).toBe(data.beds.length);
    expect(sum("stays")).toBe(data.stays.length);
    expect(sum("payments")).toBe(data.payments.length);
  });

  it("produces data the index can build from", () => {
    expect(() => buildIndex(scoped, TODAY)).not.toThrow();
  });

  it("unites several properties without losing anything", () => {
    const both = scopeToProperties(data, [sat.id, abai.id, campus.id]);
    expect(both.beds.length).toBe(data.beds.length);
    expect(both.payments.length).toBe(data.payments.length);
    expect(scopeToProperties(data, [abai.id]).beds).toEqual(scopeData(data, abai.id).beds);
  });

  it("returns the same object for 'all'", () => {
    expect(scopeData(data, "all")).toBe(data);
  });
});

describe("access", () => {
  const ids = data.properties.map((p) => p.id);

  it("gives the owner every property plus 'all'", () => {
    expect(allowedProperties("owner", ids, [])).toEqual(ids);
    expect(resolveScope("all", "owner", ids, [])).toBe("all");
  });

  it("limits an admin to their list and never to 'all'", () => {
    expect(allowedProperties("admin", ids, [ids[1]])).toEqual([ids[1]]);
    expect(resolveScope("all", "admin", ids, [ids[1]])).toBe(ids[1]);
    expect(resolveScope(ids[0], "admin", ids, [ids[1]])).toBe(ids[1]);
  });

  it("falls back to the first allowed property for an unknown id", () => {
    expect(resolveScope("gone", "owner", ids, [])).toBe(ids[0]);
  });
});
