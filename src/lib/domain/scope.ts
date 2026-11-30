/**
 * Property scope. Screens get data already narrowed to the selected property,
 * so the board, residents, money, chats, search and notifications need no
 * per-screen filtering. Django does the same with a queryset filter on
 * `property_id IN user.properties`.
 */
import type { DormData, Role } from "@/lib/types";

export type Scope = string | "all";

/** Owner sees every property; an admin only the ones they were given. */
export function allowedProperties(role: Role, propertyIds: readonly string[], adminAccess: readonly string[]): string[] {
  if (role === "owner") return [...propertyIds];
  const allowed = propertyIds.filter((id) => adminAccess.includes(id));
  return allowed.length ? allowed : [];
}

/** "All properties" is an owner view; a stale or foreign id falls back to the first allowed one. */
export function resolveScope(wanted: Scope, role: Role, propertyIds: readonly string[], adminAccess: readonly string[]): Scope {
  const allowed = allowedProperties(role, propertyIds, adminAccess);
  if (wanted === "all" && role === "owner" && allowed.length > 1) return "all";
  if (allowed.includes(wanted)) return wanted;
  return allowed[0] ?? "all";
}

export function scopeData(data: DormData, scope: Scope): DormData {
  return scope === "all" ? data : scopeToProperties(data, [scope]);
}

/** Everything that belongs to the listed properties (e.g. an admin's several dorms). */
export function scopeToProperties(data: DormData, propertyIds: readonly string[]): DormData {
  const keep = new Set(propertyIds);
  const buildings = data.buildings.filter((b) => keep.has(b.propertyId));
  const buildingIds = new Set(buildings.map((b) => b.id));
  const apartments = data.apartments.filter((a) => buildingIds.has(a.buildingId));
  const aptIds = new Set(apartments.map((a) => a.id));
  const rooms = data.rooms.filter((r) => aptIds.has(r.apartmentId));
  const roomIds = new Set(rooms.map((r) => r.id));
  const beds = data.beds.filter((b) => roomIds.has(b.roomId));
  const bedIds = new Set(beds.map((b) => b.id));
  const stays = data.stays.filter((s) => bedIds.has(s.bedId));
  const stayIds = new Set(stays.map((s) => s.id));
  const residentIds = new Set(stays.map((s) => s.residentId));
  return {
    ...data,
    properties: data.properties.filter((p) => keep.has(p.id)),
    buildings,
    apartments,
    rooms,
    beds,
    stays,
    residents: data.residents.filter((r) => residentIds.has(r.id)),
    bookings: data.bookings.filter((b) => bedIds.has(b.bedId)),
    payments: data.payments.filter((p) => stayIds.has(p.stayId)),
    chats: data.chats.filter((c) => residentIds.has(c.residentId)),
    blocks: data.blocks.filter((b) => bedIds.has(b.bedId)),
    cleaning: data.cleaning.filter((c) => bedIds.has(c.bedId)),
    inventory: data.inventory.filter((i) => aptIds.has(i.apartmentId)),
  };
}
