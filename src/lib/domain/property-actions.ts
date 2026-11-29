/**
 * Adding a property: the owner describes buildings by their shape (floors,
 * entrances, apartments per floor, rooms per apartment) and the whole
 * apartment → room → bed tree is generated from it. The Django service
 * `dorms.services.create_property` implements the same rules and limits.
 */
import type { Apartment, Bed, Building, DormData, Gender, Property, Room } from "@/lib/types";
import { type ActionContext, fail } from "./guards";

export type GenderPlan = Gender | "by-floor";

export interface NewBuildingInput {
  name: string;
  address: string;
  /** All floors, the lobby included. */
  floors: number;
  /** First floor with apartments: 2 when the ground floor is a lobby. */
  firstFloor: number;
  entrances: number;
  aptsPerFloor: number;
  /** Room capacities of one apartment, e.g. [2, 3, 4]. */
  rooms: number[];
  /** Who lives here; "by-floor" alternates men's and women's floors. */
  gender: GenderPlan;
}

export interface NewPropertyInput {
  name: string;
  city: string;
  buildings: NewBuildingInput[];
  /** Tenge per bed per month, by room capacity. */
  prices: Record<number, number>;
}

export const PROPERTY_LIMITS = {
  name: 80,
  address: 120,
  buildings: 30,
  floors: 40,
  entrances: 12,
  aptsPerFloor: 12,
  rooms: 6,
  capacity: 8,
  price: 10_000_000,
  beds: 5_000,
} as const;

export interface BuildingPlan {
  apartments: number;
  rooms: number;
  beds: number;
}

/** What a building of this shape holds. */
export function planBuilding(b: Pick<NewBuildingInput, "floors" | "firstFloor" | "entrances" | "aptsPerFloor" | "rooms">): BuildingPlan {
  const livingFloors = Math.max(0, b.floors - b.firstFloor + 1);
  const apartments = livingFloors * b.entrances * b.aptsPerFloor;
  return { apartments, rooms: apartments * b.rooms.length, beds: apartments * b.rooms.reduce((s, c) => s + c, 0) };
}

export function planProperty(buildings: readonly NewBuildingInput[]): BuildingPlan {
  return buildings.map(planBuilding).reduce((t, p) => ({ apartments: t.apartments + p.apartments, rooms: t.rooms + p.rooms, beds: t.beds + p.beds }), { apartments: 0, rooms: 0, beds: 0 });
}

/** Room capacities used anywhere in the property, ascending — each needs a price. */
export function capacitiesOf(buildings: readonly NewBuildingInput[]): number[] {
  return [...new Set(buildings.flatMap((b) => b.rooms))].sort((a, b) => a - b);
}

const isInt = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;

/** The first problem with the input, in words for the form; null when it can be created. */
export function validateNewProperty(data: DormData, input: NewPropertyInput): string | null {
  const name = input.name.trim();
  if (name.length < 2) return "Укажите название объекта";
  if (name.length > PROPERTY_LIMITS.name) return `Название — не длиннее ${PROPERTY_LIMITS.name} символов`;
  if (data.properties.some((p) => p.name.trim().toLowerCase() === name.toLowerCase())) return "Объект с таким названием уже есть";
  if (input.city.trim().length < 2) return "Укажите город";
  return validateBuildings(input.buildings, input.prices);
}

/** What the property already has: new buildings must fit next to it. */
interface Existing {
  names: readonly string[];
  beds: number;
}

const NONE: Existing = { names: [], beds: 0 };
export const nameKey = (name: string): string => name.trim().replace(/\s+/g, " ").toLowerCase();

/** The first problem with a set of new buildings and their prices; null when they can be created. */
export function validateBuildings(buildings: readonly NewBuildingInput[], prices: Record<number, number>, existing: Existing = NONE): string | null {
  if (buildings.length === 0) return "Добавьте хотя бы один корпус";
  if (existing.names.length + buildings.length > PROPERTY_LIMITS.buildings) return `Не больше ${PROPERTY_LIMITS.buildings} корпусов`;

  const taken = new Set(existing.names.map(nameKey));
  const names = new Set<string>();
  for (const [i, b] of buildings.entries()) {
    const label = b.name.trim() || `Корпус ${i + 1}`;
    if (!b.name.trim()) return `Корпус ${i + 1}: укажите название`;
    if (taken.has(nameKey(b.name))) return `Корпус «${label}» уже есть в этом объекте`;
    if (names.has(nameKey(b.name))) return `Два корпуса называются «${label}»`;
    names.add(nameKey(b.name));
    if (b.address.trim().length < 3) return `${label}: укажите адрес`;
    if (b.address.trim().length > PROPERTY_LIMITS.address) return `${label}: адрес слишком длинный`;
    if (!isInt(b.floors, 1, PROPERTY_LIMITS.floors)) return `${label}: этажей — от 1 до ${PROPERTY_LIMITS.floors}`;
    if (!isInt(b.firstFloor, 1, b.floors)) return `${label}: квартиры должны начинаться не выше последнего этажа`;
    if (!isInt(b.entrances, 1, PROPERTY_LIMITS.entrances)) return `${label}: подъездов — от 1 до ${PROPERTY_LIMITS.entrances}`;
    if (!isInt(b.aptsPerFloor, 1, PROPERTY_LIMITS.aptsPerFloor)) return `${label}: квартир на этаже — от 1 до ${PROPERTY_LIMITS.aptsPerFloor}`;
    if (b.rooms.length < 1 || b.rooms.length > PROPERTY_LIMITS.rooms) return `${label}: комнат в квартире — от 1 до ${PROPERTY_LIMITS.rooms}`;
    if (!b.rooms.every((c) => isInt(c, 1, PROPERTY_LIMITS.capacity))) return `${label}: мест в комнате — от 1 до ${PROPERTY_LIMITS.capacity}`;
  }

  for (const c of capacitiesOf(buildings)) {
    const price = prices[c];
    if (price === undefined || !isInt(price, 1, PROPERTY_LIMITS.price)) return `Укажите цену за место в ${c}-местной комнате`;
  }
  if (existing.beds + planProperty(buildings).beds > PROPERTY_LIMITS.beds) return `Не больше ${PROPERTY_LIMITS.beds} мест в одном объекте`;
  return null;
}

export interface NewBuildingsInput {
  propertyId: string;
  buildings: NewBuildingInput[];
  prices: Record<number, number>;
}

/** The property's current buildings and beds, for validating additions. */
export function existingOf(data: DormData, propertyId: string): Existing {
  const buildings = data.buildings.filter((b) => b.propertyId === propertyId);
  const ids = new Set(buildings.map((b) => b.id));
  const aptIds = new Set(data.apartments.filter((a) => ids.has(a.buildingId)).map((a) => a.id));
  const beds = data.rooms.filter((r) => aptIds.has(r.apartmentId)).reduce((n, r) => n + r.capacity, 0);
  return { names: buildings.map((b) => b.name), beds };
}

/** Each room capacity → the price most rooms of that size have in the property (to prefill the form). */
export function pricesOf(data: DormData, propertyId: string): Record<number, number> {
  const ids = new Set(data.buildings.filter((b) => b.propertyId === propertyId).map((b) => b.id));
  const aptIds = new Set(data.apartments.filter((a) => ids.has(a.buildingId)).map((a) => a.id));
  const tally = new Map<number, Map<number, number>>();
  for (const r of data.rooms) {
    if (!aptIds.has(r.apartmentId)) continue;
    const byPrice = tally.get(r.capacity) ?? new Map<number, number>();
    byPrice.set(r.price, (byPrice.get(r.price) ?? 0) + 1);
    tally.set(r.capacity, byPrice);
  }
  return Object.fromEntries([...tally].map(([c, byPrice]) => [c, [...byPrice].sort((a, b) => b[1] - a[1])[0][0]]));
}

/** "Корпус 3" → "К3", "Главное здание" → "ГЗ". */
export function shortOf(name: string): string {
  const num = name.match(/\d+/)?.[0];
  if (num) return `К${num}`;
  const initials = name.trim().split(/\s+/).map((w) => w[0]?.toUpperCase() ?? "").join("");
  return initials.slice(0, 2) || "К";
}

function genderOf(plan: GenderPlan, floor: number): Gender {
  if (plan !== "by-floor") return plan;
  return floor % 2 === 0 ? "m" : "f";
}

function buildStructure(b: NewBuildingInput, buildingId: string, prices: Record<number, number>) {
  const apartments: Apartment[] = [];
  const rooms: Room[] = [];
  const beds: Bed[] = [];
  let number = 1;
  for (let entrance = 1; entrance <= b.entrances; entrance += 1) {
    for (let floor = b.firstFloor; floor <= b.floors; floor += 1) {
      for (let k = 0; k < b.aptsPerFloor; k += 1, number += 1) {
        const apt: Apartment = { id: `${buildingId}-${number}`, buildingId, entrance, floor, number, gender: genderOf(b.gender, floor) };
        apartments.push(apt);
        b.rooms.forEach((capacity, ri) => {
          const room: Room = { id: `${apt.id}-${ri + 1}`, apartmentId: apt.id, index: ri + 1, capacity, price: prices[capacity] };
          rooms.push(room);
          for (let n = 1; n <= capacity; n += 1) beds.push({ id: `${room.id}-${n}`, roomId: room.id, index: n });
        });
      }
    }
  }
  return { apartments, rooms, beds };
}

/** Adds a property with its buildings and empty beds; returns the new data and the property's id. */
export function addProperty(data: DormData, input: NewPropertyInput, ctx: ActionContext): { data: DormData; propertyId: string } {
  const problem = validateNewProperty(data, input);
  if (problem) fail(problem);

  const property: Property = { id: ctx.id(), name: input.name.trim(), city: input.city.trim() };
  const withProperty = { ...data, properties: [...data.properties, property] };
  return { propertyId: property.id, data: appendBuildings(withProperty, property.id, input.buildings, input.prices, ctx) };
}

/** Adds buildings, with their empty beds, to an existing property. */
export function addBuildings(data: DormData, input: NewBuildingsInput, ctx: ActionContext): DormData {
  if (!data.properties.some((p) => p.id === input.propertyId)) fail("Объект не найден");
  const problem = validateBuildings(input.buildings, input.prices, existingOf(data, input.propertyId));
  if (problem) fail(problem);
  return appendBuildings(data, input.propertyId, input.buildings, input.prices, ctx);
}

function appendBuildings(data: DormData, propertyId: string, specs: readonly NewBuildingInput[], prices: Record<number, number>, ctx: ActionContext): DormData {
  const buildings: Building[] = [];
  const parts = specs.map((b) => {
    const building: Building = {
      id: ctx.id(),
      propertyId,
      name: b.name.trim(),
      short: shortOf(b.name),
      floors: b.floors,
      entrances: b.entrances,
      aptsPerFloor: b.aptsPerFloor,
      address: b.address.trim(),
    };
    buildings.push(building);
    return buildStructure(b, building.id, prices);
  });
  return {
    ...data,
    buildings: [...data.buildings, ...buildings],
    apartments: [...data.apartments, ...parts.flatMap((p) => p.apartments)],
    rooms: [...data.rooms, ...parts.flatMap((p) => p.rooms)],
    beds: [...data.beds, ...parts.flatMap((p) => p.beds)],
  };
}
