import { describe, expect, it } from "vitest";
import { seed } from "@/lib/mock/seed";
import { addItem, applyKit, attentionIndex, kitFor, removeItem, updateItem } from "./inventory";
import { buildIndex } from "./selectors";

const TODAY = "2026-11-30";
const data = seed(TODAY);
let n = 0;
const ctx = { today: TODAY, now: `${TODAY}T10:00:00`, id: () => `t${++n}`, actor: "Айгерим" };
const sat = data.buildings.find((b) => b.propertyId === "sat")!;
const room = data.rooms.find((r) => data.apartments.find((a) => a.id === r.apartmentId)!.buildingId === sat.id)!;

describe("inventory", () => {
  it("the demo has kits in every room of the first dorm and a few broken things", () => {
    expect(data.inventory.some((i) => i.roomId === room.id && i.name === "Шкаф")).toBe(true);
    expect(data.inventory.filter((i) => i.condition !== "ok").length).toBeGreaterThan(10);
  });

  it("a broken thing marks every bed of its room (or flat, for shared things) as needing repair", () => {
    const item = data.inventory.find((i) => i.roomId === room.id && i.condition === "ok")!;
    const next = updateItem(data, { itemId: item.id, condition: "repair", quantity: item.quantity, note: "  Сломана  дверца " }, ctx);
    expect(next.inventory.find((i) => i.id === item.id)).toMatchObject({ condition: "repair", note: "Сломана дверца", updatedBy: "Айгерим" });
    const idx = buildIndex(next, TODAY);
    expect(idx.beds.filter((b) => b.room.id === room.id).every((b) => b.needsRepair)).toBe(true);
    expect(attentionIndex(next.inventory).rooms.get(room.id)).toBeGreaterThanOrEqual(1);
  });

  it("adds and removes single things, refuses nonsense", () => {
    const added = addItem(data, { apartmentId: room.apartmentId, roomId: room.id, name: " Телевизор ", quantity: 1, code: " ТВ-0012 " }, ctx);
    const tv = added.inventory.at(-1)!;
    expect(tv).toMatchObject({ name: "Телевизор", code: "ТВ-0012", condition: "ok" });
    expect(removeItem(added, { itemId: tv.id }).inventory).toHaveLength(data.inventory.length);
    expect(() => addItem(data, { apartmentId: room.apartmentId, roomId: room.id, name: "Т", quantity: 1 }, ctx)).toThrow("Укажите, что это");
    expect(() => addItem(data, { apartmentId: room.apartmentId, roomId: room.id, name: "Стул", quantity: 0 }, ctx)).toThrow("Количество");
    expect(() => addItem(data, { apartmentId: room.apartmentId, roomId: "elsewhere", name: "Стул", quantity: 1 }, ctx)).toThrow("Комната не найдена");
  });

  it("a kit fills every room of that size once: applying it again adds nothing", () => {
    const lines = [...kitFor(room.capacity), { name: "Телевизор", quantity: 1 }];
    const first = applyKit(data, { buildingId: sat.id, target: room.capacity, lines }, ctx);
    const rooms = data.rooms.filter((r) => r.capacity === room.capacity && data.apartments.find((a) => a.id === r.apartmentId)!.buildingId === sat.id);
    expect(first.added).toBe(rooms.length); // only the TV was missing
    expect(applyKit(first.data, { buildingId: sat.id, target: room.capacity, lines }, ctx).added).toBe(0);
    expect(() => applyKit(data, { buildingId: sat.id, target: 8, lines }, ctx)).toThrow("нет 8-местных");
    expect(() => applyKit(data, { buildingId: sat.id, target: "flat", lines: [{ name: "Плита", quantity: 1 }, { name: "плита", quantity: 1 }] }, ctx)).toThrow("повторяются");
  });
});
