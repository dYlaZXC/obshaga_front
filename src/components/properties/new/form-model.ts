/**
 * Form state for "Новый объект": what the inputs hold (strings, as typed) and
 * how it turns into the domain input. Kept apart from the components so the
 * conversion is testable.
 */
import type { GenderPlan, NewBuildingInput, NewPropertyInput } from "@/lib/domain/property-actions";
import { capacitiesOf } from "@/lib/domain/property-actions";
import { PRICE_BY_CAPACITY } from "@/lib/mock/pricing";

export interface BuildingForm {
  key: string;
  name: string;
  address: string;
  floors: string;
  firstFloor: "1" | "2";
  entrances: string;
  aptsPerFloor: string;
  /** Room capacities as typed: "2, 3, 4". */
  rooms: string;
  gender: GenderPlan;
}

export interface PropertyForm {
  name: string;
  city: string;
  buildings: BuildingForm[];
  /** Price per bed by capacity, as typed. */
  prices: Record<number, string>;
}

/** Common apartment layouts: rooms and beds in each. */
export const ROOM_PRESETS = ["2, 3, 4", "3, 3, 4", "2, 2", "4, 4", "3"] as const;

const DEFAULT_PRICE = 40_000;

export const priceFor = (capacity: number): number => PRICE_BY_CAPACITY[capacity] ?? DEFAULT_PRICE;

let seq = 0;
const nextKey = () => `b${(seq += 1)}`;

export function newBuilding(index: number, from?: BuildingForm): BuildingForm {
  return {
    floors: "9",
    firstFloor: "2",
    entrances: "2",
    aptsPerFloor: "3",
    rooms: "2, 3, 4",
    gender: "m",
    address: "",
    ...from,
    key: nextKey(),
    name: `Корпус ${index + 1}`,
  };
}

export const emptyForm = (): PropertyForm => ({ name: "", city: "Алматы", buildings: [newBuilding(0)], prices: {} });

/** "2, 3,4" → [2, 3, 4]; anything that is not a number is dropped. */
export function parseRooms(text: string): number[] {
  return (text.match(/\d+/g) ?? []).map(Number);
}

const toNumber = (s: string): number => (s.trim() === "" ? Number.NaN : Number(s.replace(/\s/g, "")));

export function toBuildingInput(b: BuildingForm): NewBuildingInput {
  return {
    name: b.name,
    address: b.address,
    floors: toNumber(b.floors),
    firstFloor: Number(b.firstFloor),
    entrances: toNumber(b.entrances),
    aptsPerFloor: toNumber(b.aptsPerFloor),
    rooms: parseRooms(b.rooms),
    gender: b.gender,
  };
}

export function toInput(form: PropertyForm): NewPropertyInput {
  const buildings = form.buildings.map(toBuildingInput);
  const prices = Object.fromEntries(
    capacitiesOf(buildings).map((c) => [c, form.prices[c] === undefined ? priceFor(c) : toNumber(form.prices[c])]),
  );
  return { name: form.name, city: form.city, buildings, prices };
}

/** A building that can be drawn: every number in range (the preview skips the rest). */
export function isDrawable(b: NewBuildingInput): boolean {
  const ok = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max;
  return ok(b.floors, 40) && ok(b.entrances, 12) && ok(b.aptsPerFloor, 12) && b.firstFloor <= b.floors;
}
