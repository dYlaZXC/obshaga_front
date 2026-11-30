/**
 * Room inventory: what stands in each room or flat and in what condition.
 * Anyone on staff marks a condition; the owner adds and removes things and
 * fills whole buildings from a kit. Django (dorms/actions.py) applies the same rules.
 */
import type { DormData, InventoryItem, ItemCondition } from "@/lib/types";
import { type ActionContext, fail } from "./guards";

export const ITEM_NAME_MAX = 60;
export const ITEM_QTY_MAX = 99;
const NOTE_MAX = 200;
const CODE_MAX = 40;
/** A kit may not add more than this in one go (a big campus: ~1000 rooms × a few things). */
export const KIT_ITEMS_MAX = 20_000;

export const CONDITIONS: { value: ItemCondition; label: string }[] = [
  { value: "ok", label: "В порядке" },
  { value: "damaged", label: "Повреждено" },
  { value: "repair", label: "Нужен ремонт" },
  { value: "missing", label: "Нет на месте" },
];
export const CONDITION_LABEL = Object.fromEntries(CONDITIONS.map((c) => [c.value, c.label])) as Record<ItemCondition, string>;

/** Typical sets: what a room of this size or a flat usually has. */
export function kitFor(target: KitTarget): KitLine[] {
  if (target === "flat") return [{ name: "Холодильник", quantity: 1 }, { name: "Плита", quantity: 1 }, { name: "Стиральная машина", quantity: 1 }];
  return [
    { name: "Кровать", quantity: target },
    { name: "Матрас", quantity: target },
    { name: "Шкаф", quantity: 1 },
    { name: "Стол", quantity: 1 },
    { name: "Стул", quantity: target },
  ];
}

/** Rooms of this capacity, or "flat" for the things a whole flat shares. */
export type KitTarget = number | "flat";
export interface KitLine { name: string; quantity: number }

export const needsAttention = (i: Pick<InventoryItem, "condition">): boolean => i.condition !== "ok";
const key = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

function cleanName(raw: string): string {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.length < 2) fail("Укажите, что это");
  if (name.length > ITEM_NAME_MAX) fail(`Название — не длиннее ${ITEM_NAME_MAX} символов`);
  return name;
}

function cleanQty(q: number): number {
  if (!Number.isInteger(q) || q < 1 || q > ITEM_QTY_MAX) fail(`Количество — от 1 до ${ITEM_QTY_MAX}`);
  return q;
}

const optional = (raw: string | null | undefined, max: number) => raw?.trim().replace(/\s+/g, " ").slice(0, max) || null;

export interface NewItem {
  apartmentId: string;
  roomId: string | null;
  name: string;
  quantity: number;
  code?: string | null;
}

export function addItem(data: DormData, input: NewItem, ctx: ActionContext): DormData {
  if (!data.apartments.some((a) => a.id === input.apartmentId)) fail("Квартира не найдена");
  if (input.roomId !== null && !data.rooms.some((r) => r.id === input.roomId && r.apartmentId === input.apartmentId)) fail("Комната не найдена");
  const item: InventoryItem = {
    id: ctx.id(), apartmentId: input.apartmentId, roomId: input.roomId, name: cleanName(input.name), quantity: cleanQty(input.quantity),
    condition: "ok", note: null, code: optional(input.code, CODE_MAX), updatedAt: ctx.today, updatedBy: ctx.actor,
  };
  return { ...data, inventory: [...data.inventory, item] };
}

export interface ItemEdit {
  itemId: string;
  condition: ItemCondition;
  quantity: number;
  note: string | null;
}

/** Condition, count and a note («сломана дверца»). Any staff member. */
export function updateItem(data: DormData, input: ItemEdit, ctx: ActionContext): DormData {
  const item = data.inventory.find((i) => i.id === input.itemId) ?? fail("Вещь не найдена");
  if (!CONDITIONS.some((c) => c.value === input.condition)) fail("Неверное состояние");
  const next: InventoryItem = {
    ...item, condition: input.condition, quantity: cleanQty(input.quantity), note: optional(input.note, NOTE_MAX),
    updatedAt: ctx.today, updatedBy: ctx.actor,
  };
  return { ...data, inventory: data.inventory.map((i) => (i.id === item.id ? next : i)) };
}

export function removeItem(data: DormData, input: { itemId: string }): DormData {
  if (!data.inventory.some((i) => i.id === input.itemId)) fail("Вещь не найдена");
  return { ...data, inventory: data.inventory.filter((i) => i.id !== input.itemId) };
}

export interface KitInput {
  buildingId: string;
  target: KitTarget;
  lines: KitLine[];
}

/**
 * Puts a kit into every room of that size in the building (or every flat):
 * only the things a room does not have yet, so applying it twice adds nothing.
 */
export function applyKit(data: DormData, input: KitInput, ctx: ActionContext): { data: DormData; added: number } {
  if (!data.buildings.some((b) => b.id === input.buildingId)) fail("Корпус не найден");
  const lines = input.lines.map((l) => ({ name: cleanName(l.name), quantity: cleanQty(l.quantity) }));
  if (lines.length === 0) fail("Добавьте хотя бы одну вещь");
  if (new Set(lines.map((l) => key(l.name))).size !== lines.length) fail("Вещи в наборе повторяются");

  const apartments = data.apartments.filter((a) => a.buildingId === input.buildingId);
  const places: { apartmentId: string; roomId: string | null }[] = input.target === "flat"
    ? apartments.map((a) => ({ apartmentId: a.id, roomId: null }))
    : data.rooms.filter((r) => r.capacity === input.target && apartments.some((a) => a.id === r.apartmentId)).map((r) => ({ apartmentId: r.apartmentId, roomId: r.id }));
  if (places.length === 0) fail(input.target === "flat" ? "В корпусе нет квартир" : `В корпусе нет ${input.target}-местных комнат`);

  const have = new Set(data.inventory.map((i) => `${i.apartmentId}|${i.roomId ?? ""}|${key(i.name)}`));
  const added: InventoryItem[] = [];
  for (const p of places) {
    for (const l of lines) {
      if (have.has(`${p.apartmentId}|${p.roomId ?? ""}|${key(l.name)}`)) continue;
      added.push({ id: ctx.id(), ...p, name: l.name, quantity: l.quantity, condition: "ok", note: null, code: null, updatedAt: ctx.today, updatedBy: ctx.actor });
    }
  }
  if (added.length > KIT_ITEMS_MAX) fail(`Слишком много за раз: ${added.length}. Применяйте набор по корпусам`);
  return { data: { ...data, inventory: [...data.inventory, ...added] }, added: added.length };
}

/** Rooms and flats with something not in order: room ids, and flat ids for shared things. */
export function attentionIndex(items: readonly InventoryItem[]): { rooms: Map<string, number>; flats: Map<string, number> } {
  const rooms = new Map<string, number>();
  const flats = new Map<string, number>();
  for (const i of items) {
    if (!needsAttention(i)) continue;
    if (i.roomId) rooms.set(i.roomId, (rooms.get(i.roomId) ?? 0) + 1);
    else flats.set(i.apartmentId, (flats.get(i.apartmentId) ?? 0) + 1);
  }
  return { rooms, flats };
}
