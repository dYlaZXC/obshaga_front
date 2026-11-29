import { describe, expect, it } from "vitest";
import { seed } from "@/lib/mock/seed";
import { addBuildings } from "./property-actions";
import { deleteBuilding, setApartmentGender, setBuildingPrices, updateBuilding, updateProperty, whyKeepBuilding } from "./structure-actions";

const TODAY = "2026-11-29";
const data = seed(TODAY);
const sat = data.properties.find((p) => p.name === "Общежитие на Сатпаева")!;
const [k1, k2] = data.buildings.filter((b) => b.propertyId === sat.id);
let n = 0;
const ctx = { today: TODAY, now: `${TODAY}T10:00:00`, id: () => `new${++n}`, actor: "Владелец" };

describe("updateProperty / updateBuilding", () => {
  it("renames and keeps names unique, any case", () => {
    expect(updateProperty(data, { propertyId: sat.id, name: " Сатпаева  12 ", city: "Алматы" }).properties.find((p) => p.id === sat.id)?.name).toBe("Сатпаева 12");
    const other = data.properties.find((p) => p.id !== sat.id)!;
    expect(() => updateProperty(data, { propertyId: sat.id, name: other.name.toUpperCase(), city: "Алматы" })).toThrow("уже есть");
    const b = updateBuilding(data, { buildingId: k1.id, name: "Корпус 7", address: "ул. Сатпаева, 12" }).buildings.find((x) => x.id === k1.id)!;
    expect([b.name, b.short]).toEqual(["Корпус 7", "К7"]);
    expect(() => updateBuilding(data, { buildingId: k1.id, name: k2.name, address: "ул. Сатпаева, 12" })).toThrow(`Корпус «${k2.name}» уже есть`);
  });
});

describe("deleteBuilding", () => {
  it("keeps a building people lived in, removes an unused one with its beds", () => {
    expect(whyKeepBuilding(data, k1.id)).toMatch(/жили люди/);
    const tower = { name: "Пустой", address: "ул. Абая, 1", floors: 3, firstFloor: 2, entrances: 1, aptsPerFloor: 1, rooms: [2], gender: "m" as const };
    const withNew = addBuildings(data, { propertyId: sat.id, buildings: [tower], prices: { 2: 1 } }, ctx);
    const added = withNew.buildings.find((b) => b.name === "Пустой")!;
    const next = deleteBuilding(withNew, { buildingId: added.id });
    expect(next.buildings.some((b) => b.id === added.id)).toBe(false);
    expect(next.beds.length).toBe(data.beds.length);
    expect(() => deleteBuilding(data, { buildingId: k1.id })).toThrow(/жили люди/);
  });
});

describe("setBuildingPrices", () => {
  it("prices every room of that size in the building, nothing else", () => {
    const apts = new Set(data.apartments.filter((a) => a.buildingId === k1.id).map((a) => a.id));
    const cap = data.rooms.find((r) => apts.has(r.apartmentId))!.capacity;
    const next = setBuildingPrices(data, { buildingId: k1.id, capacity: cap, price: 77_000 });
    expect(next.rooms.filter((r) => apts.has(r.apartmentId) && r.capacity === cap).every((r) => r.price === 77_000)).toBe(true);
    expect(next.rooms.filter((r) => !apts.has(r.apartmentId))).toEqual(data.rooms.filter((r) => !apts.has(r.apartmentId)));
    expect(next.stays).toBe(data.stays);
    expect(() => setBuildingPrices(data, { buildingId: k1.id, capacity: 8, price: 1 })).toThrow("нет 8-местных");
    expect(() => setBuildingPrices(data, { buildingId: k1.id, capacity: cap, price: 0 })).toThrow("Неверная цена");
  });
});

describe("setApartmentGender", () => {
  it("switches an empty flat, refuses one where the other gender lives", () => {
    const bedApt = (bedId: string) => data.apartments.find((a) => a.id === data.rooms.find((r) => r.id === data.beds.find((b) => b.id === bedId)!.roomId)!.apartmentId)!;
    const lived = bedApt(data.stays.find((s) => !s.endedAt)!.bedId);
    const other = lived.gender === "m" ? "f" : "m";
    expect(() => setApartmentGender(data, { apartmentId: lived.id, gender: other }, TODAY)).toThrow(/живут/);
    // the same flat once everyone has moved out and its bookings are gone
    const rooms = new Set(data.rooms.filter((r) => r.apartmentId === lived.id).map((r) => r.id));
    const beds = new Set(data.beds.filter((b) => rooms.has(b.roomId)).map((b) => b.id));
    const emptied = {
      ...data,
      stays: data.stays.map((s) => (beds.has(s.bedId) && !s.endedAt ? { ...s, endedAt: TODAY } : s)),
      bookings: data.bookings.filter((b) => !beds.has(b.bedId)),
    };
    const empty = lived;
    const flipped = other;
    expect(setApartmentGender(emptied, { apartmentId: empty.id, gender: flipped }, TODAY).apartments.find((a) => a.id === empty.id)?.gender).toBe(flipped);
  });
});
