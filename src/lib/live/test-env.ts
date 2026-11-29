/** Test helpers: a Map-backed localStorage and JSON responses (vitest runs in node). */
import { vi } from "vitest";

export function stubLocalStorage(): Map<string, string> {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return store;
}

export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export const DJANGO_LOGIN = {
  user: { id: 7, email: "owner@example.com", first_name: "Айгерим", last_name: "Сатпаева" },
  access: "access-1",
  refresh: "refresh-1",
};
