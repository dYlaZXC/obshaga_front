/**
 * Editing a property after it was created: names and addresses, prices,
 * a flat's gender, removing an unused building. Owner only. Django
 * (dorms/actions.py) applies the same rules.
 */
import type { DormData, Gender, ISODate } from "@/lib/types";
import { fail } from "./guards";
import { nameKey, PROPERTY_LIMITS, shortOf } from "./property-actions";

const CITY_MAX = 60;
const BUILDING_NAME_MAX = 60;
const GENDER_WORD: Record<Gender, string> = { m: "мужчины", f: "женщины" };

function cleanText(raw: string, min: number, max: number, what: string): string {
  const s = raw.trim().replace(/\s+/g, " ");
  if (s.length < min) fail(`Укажите ${what}`);
  if (s.length > max) fail(`${what[0].toUpperCase()}${what.slice(1)} — не длиннее ${max} символов`);
  return s;
}

export function updateProperty(data: DormData, input: { propertyId: string; name: string; city: string }): DormData {
  const property = data.properties.find((p) => p.id === input.propertyId) ?? fail("Объект не найден");
  const name = cleanText(input.name, 2, PROPERTY_LIMITS.name, "название");
  const city = cleanText(input.city, 2, CITY_MAX, "город");
  if (data.properties.some((p) => p.id !== property.id && nameKey(p.name) === nameKey(name))) fail("Объект с таким названием уже есть");
  return { ...data, properties: data.properties.map((p) => (p.id === property.id ? { ...p, name, city } : p)) };
}

export function updateBuilding(data: DormData, input: { buildingId: string; name: string; address: string }): DormData {
  const building = data.buildings.find((b) => b.id === input.buildingId) ?? fail("Корпус не найден");
  const name = cleanText(input.name, 1, BUILDING_NAME_MAX, "название корпуса");
  const address = cleanText(input.address, 3, PROPERTY_LIMITS.address, "адрес");
  const sibling = data.buildings.find((b) => b.propertyId === building.propertyId && b.id !== building.id && nameKey(b.name) === nameKey(name));
  if (sibling) fail(`Корпус «${sibling.name}» уже есть в этом объекте`);
  const next = { ...building, name, address, short: shortOf(name) };
  return { ...data, buildings: data.buildings.map((b) => (b.id === building.id ? next : b)) };
}

/** The bed ids of a building. */
function bedsOf(data: DormData, buildingId: string): Set<string> {
  const apts = new Set(data.apartments.filter((a) => a.buildingId === buildingId).map((a) => a.id));
  const rooms = new Set(data.rooms.filter((r) => apts.has(r.apartmentId)).map((r) => r.id));
  return new Set(data.beds.filter((b) => rooms.has(b.roomId)).map((b) => b.id));
}

/** Why a building cannot be removed; null when it can. */
export function whyKeepBuilding(data: DormData, buildingId: string): string | null {
  const building = data.buildings.find((b) => b.id === buildingId);
  if (!building) return "Корпус не найден";
  if (data.buildings.filter((b) => b.propertyId === building.propertyId).length === 1) return "Это единственный корпус объекта";
  const beds = bedsOf(data, buildingId);
  if (data.stays.some((s) => beds.has(s.bedId))) return "В корпусе жили люди: история проживаний и оплат должна сохраниться";
  if (data.bookings.some((b) => beds.has(b.bedId))) return "В корпусе есть брони";
  if (data.blocks.some((b) => beds.has(b.bedId))) return "В корпусе есть блокировки мест";
  return null;
}

/** Removes a building with its flats, rooms and beds — only one nobody ever lived in. */
export function deleteBuilding(data: DormData, input: { buildingId: string }): DormData {
  const why = whyKeepBuilding(data, input.buildingId);
  if (why) fail(why);
  const apts = new Set(data.apartments.filter((a) => a.buildingId === input.buildingId).map((a) => a.id));
  const rooms = new Set(data.rooms.filter((r) => apts.has(r.apartmentId)).map((r) => r.id));
  const beds = bedsOf(data, input.buildingId);
  return {
    ...data,
    buildings: data.buildings.filter((b) => b.id !== input.buildingId),
    apartments: data.apartments.filter((a) => !apts.has(a.id)),
    rooms: data.rooms.filter((r) => !rooms.has(r.id)),
    beds: data.beds.filter((b) => !beds.has(b.id)),
    cleaning: data.cleaning.filter((c) => !beds.has(c.bedId)),
    inventory: data.inventory.filter((i) => !apts.has(i.apartmentId)),
  };
}

/**
 * The price of every room of this capacity in the building, for new
 * check-ins and bookings. People who live there keep their own price.
 */
export function setBuildingPrices(data: DormData, input: { buildingId: string; capacity: number; price: number }): DormData {
  if (!data.buildings.some((b) => b.id === input.buildingId)) fail("Корпус не найден");
  if (!Number.isInteger(input.price) || input.price < 1 || input.price > PROPERTY_LIMITS.price) fail("Неверная цена");
  const apts = new Set(data.apartments.filter((a) => a.buildingId === input.buildingId).map((a) => a.id));
  if (!data.rooms.some((r) => apts.has(r.apartmentId) && r.capacity === input.capacity)) fail(`В корпусе нет ${input.capacity}-местных комнат`);
  return { ...data, rooms: data.rooms.map((r) => (apts.has(r.apartmentId) && r.capacity === input.capacity ? { ...r, price: input.price } : r)) };
}

/** Men's or women's flat. Nobody of the other gender may live there now or be booked in later. */
export function setApartmentGender(data: DormData, input: { apartmentId: string; gender: Gender }, today: ISODate): DormData {
  const apt = data.apartments.find((a) => a.id === input.apartmentId) ?? fail("Квартира не найдена");
  if (apt.gender === input.gender) return data;
  const rooms = new Set(data.rooms.filter((r) => r.apartmentId === apt.id).map((r) => r.id));
  const beds = new Set(data.beds.filter((b) => rooms.has(b.roomId)).map((b) => b.id));
  const residents = new Map(data.residents.map((r) => [r.id, r]));
  const living = data.stays.some((s) => beds.has(s.bedId) && !s.endedAt && residents.get(s.residentId)?.gender !== input.gender);
  const booked = data.bookings.some((b) => beds.has(b.bedId) && (b.until === null || b.until > today) && b.gender !== input.gender);
  if (living || booked) fail(`В квартире ${living ? "живут" : "забронированы"} ${GENDER_WORD[input.gender === "m" ? "f" : "m"]}: сначала переселите их или отмените брони`);
  return { ...data, apartments: data.apartments.map((a) => (a.id === apt.id ? { ...a, gender: input.gender } : a)) };
}
