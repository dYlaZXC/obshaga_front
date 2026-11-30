"use client";

/**
 * The dorm data and every action on it, in two modes:
 * - demo («Посмотреть демо»): seeded `data` in localStorage, actions applied
 *   locally by the pure domain functions;
 * - live (signed in): `live.data` comes from Django (/api/dorms/snapshot);
 *   each action is checked locally first (same rules, instant message), then
 *   sent to the server, and the server's patch is applied.
 * Components call the same methods either way.
 */
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import * as A from "@/lib/domain/actions";
import { DORM_TIME_ZONE, nowInZone, nowLocalISO, todayISO } from "@/lib/domain/dates";
import { DATA_VERSION, seed } from "@/lib/mock/seed";
import type { DormData, Role } from "@/lib/types";
import { addBuildings, addProperty, type NewBuildingsInput, type NewPropertyInput } from "@/lib/domain/property-actions";
import { updateResident, voidPayment, type ResidentEdit } from "@/lib/domain/corrections";
import * as S from "@/lib/domain/structure-actions";
import { importResidents, type ImportRow } from "@/lib/domain/import";
import * as I from "@/lib/domain/inventory";
import type { Scope } from "@/lib/domain/scope";
import { createBuildings, createOrganization, createProperty, fetchSnapshot, postAction, type ApiResult } from "@/lib/live/api";
import { applyPatch, type Patch } from "@/lib/live/patch";
import { useSession } from "./session-store";
import { toast } from "./toast-store";

export type Result = { ok: true } | { ok: false; error: string };

export interface LiveState {
  status: "idle" | "loading" | "ready" | "error";
  data: DormData | null;
  organization: { id: number; name: string } | null;
  error: string | null;
  /** Date.now() of the last successful load. */
  loadedAt: number;
}

const LIVE_IDLE: LiveState = { status: "idle", data: null, organization: null, error: null, loadedAt: 0 };

type Payload<F> = F extends (data: DormData, input: infer I, ...rest: never[]) => DormData ? I : never;

interface DormState {
  /** Demo data (persisted in this browser). */
  data: DormData | null;
  /** Signed-in data from Django (memory only). */
  live: LiveState;
  /** Loads (or, with `quiet`, refreshes without a splash) the signed-in data. */
  loadLive: (opts?: { quiet?: boolean }) => Promise<void>;
  /** Forget the signed-in data (sign-out). */
  dropLive: () => void;
  /** First sign-in: start an organization and become its owner. */
  startOrganization: (name: string) => Promise<Result>;
  role: Role;
  /** Selected property, or "all" (owner only). Resolved against access in DormProvider. */
  scope: Scope;
  setScope: (scope: Scope) => void;
  unlockedUntil: number;
  ensureData: () => void;
  reset: () => void;
  setRole: (role: Role) => void;
  unlock: (ttlMs: number) => void;
  lock: () => void;

  checkIn: (i: Payload<typeof A.checkIn>) => Promise<Result>;
  bookBed: (i: Payload<typeof A.bookBed>) => Promise<Result>;
  cancelBooking: (bookingId: string) => Promise<Result>;
  acceptPayment: (i: Payload<typeof A.acceptPayment>) => Promise<Result>;
  extendStay: (i: Payload<typeof A.extendStay>) => Promise<Result>;
  moveResident: (i: Payload<typeof A.moveResident>) => Promise<Result>;
  evict: (i: Payload<typeof A.evict>) => Promise<Result>;
  sendMessage: (i: Payload<typeof A.sendMessage>) => Promise<Result>;
  /** Bulk send in one write — persisting ~1 MB per message would stall the UI. */
  sendMessages: (list: Payload<typeof A.sendMessage>[]) => Promise<Result>;
  markChatRead: (residentId: string) => void;
  addBlock: (i: Payload<typeof A.addBlock>) => Promise<Result>;
  endBlock: (blockId: string) => Promise<Result>;
  setCleaning: (i: Payload<typeof A.setCleaning>) => Promise<Result>;
  /** Owner only. On success, the new property's id (to switch to it). */
  addProperty: (i: NewPropertyInput) => Promise<{ ok: true; propertyId: string } | { ok: false; error: string }>;
  /** Fix a resident's name, phone, IIN or gender. */
  updateResident: (i: ResidentEdit) => Promise<Result>;
  /** Cancel a payment entered by mistake (admin: today's only). */
  voidPayment: (i: { paymentId: string; reason: string }) => Promise<Result>;
  /** Inventory: anyone marks a condition; the owner adds, removes and fills buildings from a kit. */
  updateItem: (i: I.ItemEdit) => Promise<Result>;
  addItem: (i: I.NewItem) => Promise<Result>;
  removeItem: (i: { itemId: string }) => Promise<Result>;
  /** On success, how many things were added (rooms that had them are skipped). */
  applyKit: (i: I.KitInput) => Promise<{ ok: true; added: number } | { ok: false; error: string }>;
  /** Moving residents in from a spreadsheet: all rows or none. */
  importResidents: (rows: ImportRow[]) => Promise<Result>;
  /** Owner only: editing a property after it was created. */
  updateProperty: (i: Parameters<typeof S.updateProperty>[1]) => Promise<Result>;
  updateBuilding: (i: Parameters<typeof S.updateBuilding>[1]) => Promise<Result>;
  deleteBuilding: (i: Parameters<typeof S.deleteBuilding>[1]) => Promise<Result>;
  setBuildingPrices: (i: Parameters<typeof S.setBuildingPrices>[1]) => Promise<Result>;
  setApartmentGender: (i: Parameters<typeof S.setApartmentGender>[1]) => Promise<Result>;
  /** Owner only: more buildings for an existing property. */
  addBuildings: (i: NewBuildingsInput) => Promise<Result>;
}

export const STORAGE_KEY = "hostel-mvp";

/**
 * localStorage can throw (quota ~5 MB, private mode). Never let that escape
 * a click handler: keep working in memory and tell the user it was not saved.
 */
const safeStorage: StateStorage = {
  getItem: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      toast("Не удалось сохранить в браузере — изменения пропадут после перезагрузки", "error");
    }
  },
  removeItem: (k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* nothing stored, nothing to remove */
    }
  },
};

const ARRAY_KEYS = ["properties", "buildings", "apartments", "rooms", "beds", "residents", "stays", "bookings", "payments", "chats", "blocks", "cleaning", "inventory"] as const;

/**
 * A backend one release behind may not send a newer collection yet (e.g.
 * `inventory`): treat a missing list as empty instead of breaking every screen.
 */
export function withAllCollections(d: DormData): DormData {
  const o = d as unknown as Record<string, unknown>;
  const missing = ARRAY_KEYS.filter((k) => !Array.isArray(o[k]));
  return missing.length ? { ...d, ...Object.fromEntries(missing.map((k) => [k, []])) } : d;
}

/** Cheap structural check: a blob with the right version but wrong shape is reseeded. */
function isDormData(d: unknown): d is DormData {
  if (!d || typeof d !== "object") return false;
  const o = d as Record<string, unknown>;
  return o.version === DATA_VERSION && ARRAY_KEYS.every((k) => Array.isArray(o[k]));
}

/** Shown as "Внёс" / "Поставил" on records. Real staff names come with Django auth. */
const ACTOR: Record<Role, string> = { owner: "Владелец", admin: "Администратор" };

/**
 * Signed in, the local check must agree with the server, which counts days on
 * the dorm's clock; the demo uses the browser's.
 */
const makeCtx = (role: Role, isLive = false): A.ActionContext => {
  const now = isLive ? nowInZone(DORM_TIME_ZONE) : nowLocalISO();
  return { today: now.slice(0, 10), now, id: () => crypto.randomUUID(), actor: ACTOR[role] };
};

/**
 * The demo is switched on per tab (sessionStorage): opening the demo in one
 * tab must not turn a signed-in tab into the demo on its next reload.
 */
const DEMO_KEY = "dorm.demoUntil";

export function readDemoUntil(): number {
  try {
    return Number(sessionStorage.getItem(DEMO_KEY)) || 0;
  } catch {
    return 0; // no sessionStorage (server, tests, locked-down browser): no demo
  }
}

function writeDemoUntil(until: number): void {
  try {
    if (until > 0) sessionStorage.setItem(DEMO_KEY, String(until));
    else sessionStorage.removeItem(DEMO_KEY);
  } catch {
    /* the in-memory flag still works for this page */
  }
}

/** Demo is on while its unlock lasts; otherwise the app is the signed-in one. */
export const isDemoActive = (s: Pick<DormState, "unlockedUntil">): boolean => s.unlockedUntil > Date.now();

/** A failed server call → a result; an ended session sends the user back to sign-in. */
function failed(r: Extract<ApiResult<unknown>, { ok: false }>): { ok: false; error: string } {
  if (r.isSignedOut) useSession.setState({ status: "signed-out", user: null });
  return { ok: false, error: r.error };
}

export const useDorm = create<DormState>()(
  persist(
    (set, get) => {
      const ctx = () => makeCtx(get().role, !isDemoActive(get()));
      /** Runs a domain action on demo data; turns DomainError into a user-facing result. */
      const apply = (fn: (d: DormData) => DormData): Result => {
        const data = get().data;
        if (!data) return { ok: false, error: "Данные ещё загружаются" };
        try {
          set({ data: fn(data) });
          return { ok: true };
        } catch (e) {
          if (e instanceof A.DomainError) return { ok: false, error: e.message };
          throw e;
        }
      };
      const patchLive = (patch: Patch) => {
        const live = get().live;
        if (live.data) set({ live: { ...live, data: applyPatch(live.data, patch) } });
      };
      /**
       * One action in either mode. Live: the same rule runs locally first, so an
       * obvious mistake is shown without a round trip; the server decides.
       */
      const act = async (name: string, body: unknown, local: (d: DormData) => DormData): Promise<Result> => {
        if (isDemoActive(get())) return apply(local);
        const data = get().live.data;
        if (!data) return { ok: false, error: "Данные ещё загружаются" };
        try {
          local(data);
        } catch (e) {
          if (e instanceof A.DomainError) return { ok: false, error: e.message };
          throw e;
        }
        const r = await postAction(name, body);
        if (!r.ok) return failed(r);
        patchLive(r.value);
        return { ok: true };
      };

      /** Changes to the property itself: the owner's, never an admin's. */
      const ownerAct = (name: string, body: unknown, local: (d: DormData) => DormData): Promise<Result> =>
        get().role === "owner" ? act(name, body, local) : Promise.resolve({ ok: false, error: "Это может сделать только владелец" });

      return {
        data: null,
        live: LIVE_IDLE,
        role: "owner",
        scope: "sat",
        setScope: (scope) => set({ scope }),
        unlockedUntil: 0,
        ensureData: () => {
          if (!isDormData(get().data)) set({ data: seed(todayISO(), undefined, nowLocalISO()) });
        },
        reset: () => {
          if (isDemoActive(get())) set({ data: seed(todayISO(), undefined, nowLocalISO()) });
          else void get().loadLive();
        },
        setRole: (role) => set({ role }),
        unlock: (ttlMs) => {
          const until = Date.now() + ttlMs;
          writeDemoUntil(until);
          set({ unlockedUntil: until });
        },
        lock: () => {
          writeDemoUntil(0);
          set({ unlockedUntil: 0 });
        },

        loadLive: async ({ quiet = false } = {}) => {
          if (!quiet) set({ live: { ...get().live, status: "loading", error: null } });
          const r = await fetchSnapshot();
          if (!r.ok) {
            failed(r);
            // a failed background refresh keeps what is on screen
            if (!quiet || get().live.status !== "ready") set({ live: { ...get().live, status: "error", error: r.error } });
            return;
          }
          const { data, organization, role } = r.value;
          set({ live: { status: "ready", data: data ? withAllCollections(data) : null, organization, error: null, loadedAt: Date.now() }, ...(role ? { role } : {}) });
        },
        dropLive: () => set({ live: LIVE_IDLE }),
        startOrganization: async (name) => {
          const r = await createOrganization(name.trim());
          if (!r.ok) return failed(r);
          await get().loadLive();
          return { ok: true };
        },

        checkIn: (i) => act("checkIn", i, (d) => A.checkIn(d, i, ctx())),
        bookBed: (i) => act("bookBed", i, (d) => A.bookBed(d, i, ctx())),
        cancelBooking: (id) => act("cancelBooking", { bookingId: id }, (d) => A.cancelBooking(d, id)),
        acceptPayment: (i) => act("acceptPayment", i, (d) => A.acceptPayment(d, i, ctx())),
        extendStay: (i) => act("extendStay", i, (d) => A.extendStay(d, i, ctx())),
        moveResident: (i) => act("moveResident", i, (d) => A.moveResident(d, i, ctx())),
        evict: (i) => act("evict", i, (d) => A.evict(d, i, ctx())),
        sendMessage: (i) => act("sendMessages", { messages: [i] }, (d) => A.sendMessage(d, i, ctx())),
        sendMessages: (list) => act("sendMessages", { messages: list }, (d) => list.reduce((acc, i) => A.sendMessage(acc, i, ctx()), d)),
        addBlock: (i) => act("addBlock", i, (d) => A.addBlock(d, i, ctx())),
        endBlock: (id) => act("endBlock", { blockId: id }, (d) => A.endBlock(d, id, ctx())),
        setCleaning: (i) => act("setCleaning", i, (d) => A.setCleaning(d, i, ctx())),
        updateResident: (i) => act("updateResident", i, (d) => updateResident(d, i)),
        importResidents: (rows) => act("importResidents", { rows }, (d) => importResidents(d, { rows }, ctx())),
        updateItem: (i) => act("updateItem", i, (d) => I.updateItem(d, i, ctx())),
        addItem: (i) => ownerAct("addItem", i, (d) => I.addItem(d, i, ctx())),
        removeItem: (i) => ownerAct("removeItem", i, (d) => I.removeItem(d, i)),
        applyKit: async (i) => {
          const before = (isDemoActive(get()) ? get().data : get().live.data)?.inventory.length ?? 0;
          const r = await ownerAct("applyKit", i, (d) => I.applyKit(d, i, ctx()).data);
          if (!r.ok) return r;
          const after = (isDemoActive(get()) ? get().data : get().live.data)?.inventory.length ?? 0;
          return { ok: true, added: after - before };
        },
        updateProperty: (i) => ownerAct("updateProperty", i, (d) => S.updateProperty(d, i)),
        updateBuilding: (i) => ownerAct("updateBuilding", i, (d) => S.updateBuilding(d, i)),
        deleteBuilding: (i) => ownerAct("deleteBuilding", i, (d) => S.deleteBuilding(d, i)),
        setBuildingPrices: (i) => ownerAct("setBuildingPrices", i, (d) => S.setBuildingPrices(d, i)),
        setApartmentGender: (i) => ownerAct("setApartmentGender", i, (d) => S.setApartmentGender(d, i, ctx().today)),
        voidPayment: (i) => act("voidPayment", i, (d) => voidPayment(d, i, ctx(), get().role === "owner")),
        addProperty: async (i) => {
          if (get().role !== "owner") return { ok: false, error: "Добавлять объекты может только владелец" };
          if (!isDemoActive(get())) {
            const r = await createProperty(i);
            if (!r.ok) return failed(r);
            await get().loadLive({ quiet: true });
            return { ok: true, propertyId: String(r.value.id) };
          }
          let propertyId = "";
          const r = apply((d) => {
            const out = addProperty(d, i, ctx());
            propertyId = out.propertyId;
            return out.data;
          });
          return r.ok ? { ok: true, propertyId } : r;
        },
        addBuildings: async (i) => {
          if (get().role !== "owner") return { ok: false, error: "Добавлять корпуса может только владелец" };
          if (isDemoActive(get())) return apply((d) => addBuildings(d, i, ctx()));
          const data = get().live.data;
          if (!data) return { ok: false, error: "Данные ещё загружаются" };
          try {
            addBuildings(data, i, ctx()); // same rules first: an instant message for an obvious mistake
          } catch (e) {
            if (e instanceof A.DomainError) return { ok: false, error: e.message };
            throw e;
          }
          const r = await createBuildings(i);
          if (!r.ok) return failed(r);
          await get().loadLive({ quiet: true });
          return { ok: true };
        },
        markChatRead: (rid) => {
          if (isDemoActive(get())) {
            apply((d) => A.markChatRead(d, rid));
            return;
          }
          // shown as read at once; the server is told in the background
          const data = get().live.data;
          if (data) set({ live: { ...get().live, data: A.markChatRead(data, rid) } });
          void postAction("markChatRead", { residentId: rid }).then((r) => {
            if (r.ok) return;
            failed(r);
            toast(r.error, "error");
          });
        },
      };
    },
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => safeStorage),
      skipHydration: true,
      partialize: ({ data, role, scope }) => ({ data, role, scope }),
      // The demo switch belongs to the tab, not to localStorage (older blobs still carry it).
      merge: (persisted, current) => {
        return { ...current, ...(persisted as Partial<DormState> | undefined), unlockedUntil: readDemoUntil() };
      },
    },
  ),
);
