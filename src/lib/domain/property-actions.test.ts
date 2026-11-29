import { describe, expect, it } from "vitest";
import { seed } from "@/lib/mock/seed";
import { buildIndex } from "./selectors";
import {
  addBuildings, addProperty, capacitiesOf, existingOf, planBuilding, planProperty, pricesOf, shortOf, validateNewProperty,
  type NewBuildingInput, type NewPropertyInput,
} from "./property-actions";

const TODAY = "2026-11-29";
const data = seed(TODAY);
let n = 0;
const ctx = { today: TODAY, now: `${TODAY}T10:00`, id: () => `id${++n}`, actor: "Владелец" };

const tower: NewBuildingInput = { name: "Корпус 1", address: "ул. Тестовая, 1", floors: 5, firstFloor: 2, entrances: 2, aptsPerFloor: 3, rooms: [2, 3], gender: "m" };
const input = (over: Partial<NewPropertyInput> = {}): NewPropertyInput => ({
  name: "Новый дом", city: "Алматы", buildings: [tower], prices: { 2: 50_000, 3: 40_000 }, ...over,
});

describe("planBuilding", () => {
  it("counts apartments on living floors only, then rooms and beds", () => {
    // floors 2..5 = 4 living floors × 2 entrances × 3 per floor
    expect(planBuilding(tower)).toEqual({ apartments: 24, rooms: 48, beds: 120 });
    expect(planBuilding({ ...tower, firstFloor: 1 }).apartments).toBe(30);
  });

  it("adds up a property", () => {
    expect(planProperty([tower, tower]).beds).toBe(240);
    expect(capacitiesOf([tower, { ...tower, rooms: [4, 2] }])).toEqual([2, 3, 4]);
  });
});

describe("validateNewProperty", () => {
  it("accepts a well-formed property", () => {
    expect(validateNewProperty(data, input())).toBeNull();
  });

  it.each([
    [{ name: " " }, /название объекта/],
    [{ name: data.properties[0].name.toUpperCase() }, /уже есть/],
    [{ city: "" }, /город/],
    [{ buildings: [] }, /хотя бы один корпус/],
    [{ buildings: [tower, { ...tower }] }, /Два корпуса/],
    [{ buildings: [{ ...tower, address: "" }] }, /адрес/],
    [{ buildings: [{ ...tower, floors: 0 }] }, /этажей/],
    [{ buildings: [{ ...tower, firstFloor: 6 }] }, /не выше последнего/],
    [{ buildings: [{ ...tower, rooms: [] }] }, /комнат/],
    [{ buildings: [{ ...tower, rooms: [2, 9] }] }, /мест в комнате/],
    [{ prices: { 2: 50_000 } }, /3-местной/],
    [{ buildings: [{ ...tower, floors: 40, firstFloor: 1, entrances: 12, aptsPerFloor: 12 }] }, /Не больше 5000 мест/],
  ])("rejects %o", (over, message) => {
    expect(validateNewProperty(data, input(over as Partial<NewPropertyInput>))).toMatch(message);
  });
});

describe("addProperty", () => {
  const { data: next, propertyId } = addProperty(data, input({ name: "  Новый дом  " }), ctx);

  it("adds the property, trimmed, with its buildings", () => {
    const p = next.properties.find((x) => x.id === propertyId);
    expect(p?.name).toBe("Новый дом");
    const bs = next.buildings.filter((b) => b.propertyId === propertyId);
    expect(bs).toHaveLength(1);
    expect(bs[0]).toMatchObject({ name: "Корпус 1", short: "К1", floors: 5, entrances: 2 });
  });

  it("generates exactly the planned apartments, rooms and beds, all empty", () => {
    const idx = buildIndex(next, TODAY);
    const beds = idx.beds.filter((b) => b.building.propertyId === propertyId);
    expect(beds).toHaveLength(planBuilding(tower).beds);
    expect(beds.every((b) => b.status === "free" && b.stay === null)).toBe(true);
    expect(new Set(beds.map((b) => b.apartment.floor))).toEqual(new Set([2, 3, 4, 5]));
    expect(beds.find((b) => b.room.capacity === 3)?.room.price).toBe(40_000);
  });

  it("leaves the old data untouched", () => {
    expect(next.beds.length - data.beds.length).toBe(120);
    expect(data.properties.some((p) => p.id === propertyId)).toBe(false);
  });

  it("alternates men's and women's floors when asked", () => {
    const { data: d, propertyId: id } = addProperty(data, input({ name: "Смешанный", buildings: [{ ...tower, gender: "by-floor" }] }), ctx);
    const bIds = new Set(d.buildings.filter((b) => b.propertyId === id).map((b) => b.id));
    const apts = d.apartments.filter((a) => bIds.has(a.buildingId));
    expect(apts.filter((a) => a.floor === 2).every((a) => a.gender === "m")).toBe(true);
    expect(apts.filter((a) => a.floor === 3).every((a) => a.gender === "f")).toBe(true);
  });

  it("refuses invalid input with the same message as the form", () => {
    expect(() => addProperty(data, input({ city: "" }), ctx)).toThrow(/город/);
  });
});

describe("shortOf", () => {
  it("abbreviates a building name", () => {
    expect(shortOf("Корпус 12")).toBe("К12");
    expect(shortOf("Главное здание")).toBe("ГЗ");
  });
});

describe("addBuildings", () => {
  const sat = () => data.properties.find((p) => p.name === "Общежитие на Сатпаева")!.id;

  it("adds a building with empty beds to an existing property, numbering its flats from 1", () => {
    const before = existingOf(data, sat());
    const next = addBuildings(data, { propertyId: sat(), buildings: [{ ...tower, name: "Корпус 3" }], prices: { 2: 50_000, 3: 40_000 } }, ctx);
    const added = next.buildings.find((b) => b.propertyId === sat() && b.name === "Корпус 3")!;
    expect(added.short).toBe("К3");
    expect(next.apartments.filter((a) => a.buildingId === added.id).map((a) => a.number).slice(0, 3)).toEqual([1, 2, 3]);
    expect(existingOf(next, sat()).beds).toBe(before.beds + 120);
    expect(next.stays).toBe(data.stays);
  });

  it("refuses a name the property already has, any case, and an unknown property", () => {
    expect(() => addBuildings(data, { propertyId: sat(), buildings: [{ ...tower, name: "корпус 1" }], prices: { 2: 1, 3: 1 } }, ctx))
      .toThrow("Корпус «корпус 1» уже есть в этом объекте");
    expect(() => addBuildings(data, { propertyId: "nope", buildings: [tower], prices: { 2: 1, 3: 1 } }, ctx)).toThrow("Объект не найден");
  });

  it("counts the existing beds against the limit", () => {
    const huge = { ...tower, name: "Башня", floors: 40, firstFloor: 1, entrances: 4, aptsPerFloor: 8, rooms: [4] };
    expect(() => addBuildings(data, { propertyId: sat(), buildings: [huge], prices: { 4: 1 } }, ctx)).toThrow("Не больше 5000 мест");
  });

  it("prefills prices with the most common price per room size", () => {
    const prices = pricesOf(data, sat());
    expect(Object.keys(prices).length).toBeGreaterThan(0);
    expect(Object.values(prices).every((p) => p > 0)).toBe(true);
  });
});
