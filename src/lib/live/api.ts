/**
 * The browser side of the Django dorms API, through the Next proxy
 * /api/dorms/* (src/app/api/dorms/[...path]/route.ts), which adds the session.
 */
import type { NewBuildingInput, NewBuildingsInput, NewPropertyInput } from "@/lib/domain/property-actions";
import type { DormData, ISODate, Role } from "@/lib/types";
import type { Patch } from "./patch";

export interface Snapshot {
  today: ISODate;
  user: { name: string };
  organization: { id: number; name: string } | null;
  role: Role | null;
  data: DormData | null;
}

export type ApiResult<T> = { ok: true; value: T } | { ok: false; error: string; isSignedOut?: boolean };

const OFFLINE = "Нет связи с сервером. Проверьте интернет и попробуйте ещё раз";

/** DRF answers {"error": "..."} or {"field": ["..."]}; the first message is enough for a toast. */
export function firstError(body: unknown): string | null {
  if (typeof body === "string") return body;
  if (Array.isArray(body)) return body.length ? firstError(body[0]) : null;
  if (body && typeof body === "object") {
    const o = body as Record<string, unknown>;
    if (typeof o.error === "string") return o.error;
    if (typeof o.detail === "string") return o.detail;
    for (const v of Object.values(o)) {
      const m = firstError(v);
      if (m) return m;
    }
  }
  return null;
}

async function call<T>(path: string, body?: unknown): Promise<ApiResult<T>> {
  let r: Response;
  try {
    r = await fetch(`/api/dorms/${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return { ok: false, error: OFFLINE };
  }
  const data: unknown = await r.json().catch(() => null);
  if (r.ok && data !== null) return { ok: true, value: data as T };
  return { ok: false, error: firstError(data) ?? "Не удалось сохранить", isSignedOut: r.status === 401 };
}

export const fetchSnapshot = () => call<Snapshot>("snapshot");

export const postAction = (name: string, body: unknown) => call<Patch>(`actions/${name}`, body);

export const createOrganization = (name: string) => call<{ id: number; name: string }>("organizations", { name });

/** A building from the frontend's form → the shape dorms/serializers.py expects. */
const toBuildingPayload = (b: NewBuildingInput) => ({
  name: b.name.trim(),
  address: b.address.trim(),
  floors: b.floors,
  first_floor: b.firstFloor,
  entrances: b.entrances,
  apts_per_floor: b.aptsPerFloor,
  rooms: b.rooms,
  gender: b.gender,
});

const toPricesPayload = (prices: Record<number, number>) => Object.fromEntries(Object.entries(prices).map(([k, v]) => [String(k), v]));

/** The frontend's property form → the shape of POST /dorms/properties/. */
export function toPropertyPayload(i: NewPropertyInput) {
  return { name: i.name.trim(), city: i.city.trim(), prices: toPricesPayload(i.prices), buildings: i.buildings.map(toBuildingPayload) };
}

export const createProperty = (i: NewPropertyInput) => call<{ id: number }>("properties", toPropertyPayload(i));

/** POST /dorms/properties/<id>/buildings/ — more buildings for an existing property. */
export const createBuildings = (i: NewBuildingsInput) =>
  call<{ buildings: { id: number }[] }>(`properties/${encodeURIComponent(i.propertyId)}/buildings`, {
    buildings: i.buildings.map(toBuildingPayload),
    prices: toPricesPayload(i.prices),
  });
