/**
 * The Django dorms API (/api/v1/dorms/*), called from the browser as the
 * signed-in user (src/lib/live/django.ts adds and renews the token).
 */
import type { NewBuildingInput, NewBuildingsInput, NewPropertyInput } from "@/lib/domain/property-actions";
import type { DormData, ISODate, Role } from "@/lib/types";
import { authFetch } from "./django";
import type { Patch } from "./patch";

export interface Snapshot {
  today: ISODate;
  user: { name: string };
  organization: { id: number; name: string } | null;
  role: Role | null;
  data: DormData | null;
}

export type ApiResult<T> = { ok: true; value: T } | { ok: false; error: string; isSignedOut?: boolean };

const SESSION_ENDED = "Сессия закончилась — войдите снова";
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

/** Only these paths exist; anything else is a programming error, refused before it leaves the browser. */
const ROUTES: RegExp[] = [
  /^snapshot$/, /^organizations$/, /^properties$/, /^properties\/[\w-]{1,40}\/buildings$/, /^actions\/[a-zA-Z]{1,40}$/,
  /^staff$/, /^staff\/\d{1,10}$/, /^staff\/\d{1,10}\/password$/,
];

type Method = "GET" | "POST" | "PATCH" | "DELETE";

async function call<T>(path: string, body?: unknown, method: Method = body === undefined ? "GET" : "POST"): Promise<ApiResult<T>> {
  if (!ROUTES.some((r) => r.test(path))) return { ok: false, error: "Неизвестный адрес API" };
  const r = await authFetch(`/api/v1/dorms/${path}/`, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r) return { ok: false, error: OFFLINE };
  if (r.status === 204) return { ok: true, value: null as T };
  const data: unknown = await r.json().catch(() => null);
  if (r.ok && data !== null) return { ok: true, value: data as T };
  if (r.status >= 500) return { ok: false, error: "Сервер недоступен. Попробуйте ещё раз" };
  if (r.status === 401) return { ok: false, error: SESSION_ENDED, isSignedOut: true };
  return { ok: false, error: firstError(data) ?? "Не удалось сохранить" };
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

// ── «Сотрудники» (owner) ─────────────────────────────────────────────────────

export interface Member {
  id: number;
  email: string;
  name: string;
  role: Role;
  /** The properties an admin sees (empty for the owner, who sees all). */
  propertyIds: string[];
  isYou: boolean;
  /** The account was made here: the owner may give it a new password. */
  canResetPassword: boolean;
  isActive: boolean;
}

export interface NewMember {
  email: string;
  firstName: string;
  lastName: string;
  propertyIds: string[];
}

const ids = (list: readonly string[]) => list.map(Number);

export const listStaff = () => call<{ members: Member[] }>("staff");
/** `password` comes back once, for a new account only. */
export const addStaff = (m: NewMember) =>
  call<{ member: Member; isNewAccount: boolean; password?: string }>("staff", { ...m, propertyIds: ids(m.propertyIds) });
export const setStaffAccess = (id: number, propertyIds: string[]) => call<{ member: Member }>(`staff/${id}`, { propertyIds: ids(propertyIds) }, "PATCH");
export const removeStaff = (id: number) => call<null>(`staff/${id}`, undefined, "DELETE");
export const resetStaffPassword = (id: number) => call<{ password: string }>(`staff/${id}/password`, {});
