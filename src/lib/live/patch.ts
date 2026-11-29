/**
 * What a server action changed (dorms/actions.py → Patch): records to put
 * and keys to drop. Records are keyed by `id`, except housekeeping marks
 * (by `bedId`) and chats (by `residentId`).
 */
import type { DormData } from "@/lib/types";

type Collections = Omit<DormData, "version" | "seededAt">;
export type Collection = keyof Collections;

export interface Patch {
  upsert: { [K in Collection]?: Collections[K] };
  remove: { [K in Collection]?: string[] };
}

const keyOf = (kind: Collection, record: object): string => {
  const r = record as Record<string, unknown>;
  const key = kind === "cleaning" ? r.bedId : kind === "chats" ? r.residentId : r.id;
  return String(key);
};

function merge<T extends object>(kind: Collection, list: readonly T[], put: readonly T[] = [], drop: readonly string[] = []): T[] {
  if (put.length === 0 && drop.length === 0) return list as T[];
  const gone = new Set(drop);
  const fresh = new Map(put.map((r) => [keyOf(kind, r), r]));
  const kept = list.filter((r) => !gone.has(keyOf(kind, r))).map((r) => {
    const next = fresh.get(keyOf(kind, r));
    if (next) fresh.delete(keyOf(kind, r));
    return next ?? r;
  });
  return [...kept, ...fresh.values()];
}

/** A new DormData with the patch applied; the input is not changed. */
export function applyPatch(data: DormData, patch: Patch): DormData {
  const kinds = new Set<Collection>([...Object.keys(patch.upsert ?? {}), ...Object.keys(patch.remove ?? {})] as Collection[]);
  const next: DormData = { ...data };
  for (const kind of kinds) {
    if (!Array.isArray(data[kind])) continue; // unknown kind from a newer server
    (next[kind] as object[]) = merge(kind, data[kind] as object[], patch.upsert?.[kind] as object[] | undefined, patch.remove?.[kind]);
  }
  return next;
}
