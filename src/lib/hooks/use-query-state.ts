"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/**
 * Shareable UI state in the URL (filters, open resident, selected chat).
 * `allowed` whitelists values so a hand-edited URL cannot inject junk state.
 */
export function useQueryState<T extends string>(key: string, fallback: T, allowed?: readonly T[]): [T, (v: T | null) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get(key);
  const value = raw !== null && (!allowed || (allowed as readonly string[]).includes(raw)) ? (raw as T) : fallback;

  const setValue = useCallback(
    (v: T | null) => {
      const next = new URLSearchParams(window.location.search);
      if (v === null || v === fallback) next.delete(key);
      else next.set(key, v);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [key, fallback, pathname, router],
  );

  return [value, setValue];
}

/** Opens the resident card from anywhere, keeping the current page. */
export function useResidentLink(): (residentId: string | null) => void {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(
    (id) => {
      const next = new URLSearchParams(window.location.search);
      if (id) next.set("r", id);
      else next.delete("r");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router],
  );
}

/** Sets several params in one navigation (two separate setters would race on the same old URL). */
export function useQueryPatch(): (patch: Record<string, string | null>) => void {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(
    (patch) => {
      const next = new URLSearchParams(window.location.search);
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === "") next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router],
  );
}

/** Opens the bed card (`?bed=`) from anywhere — the URL makes it shareable. */
export function useBedLink(): (bedId: string | null) => void {
  const patch = useQueryPatch();
  return useCallback((id) => patch({ bed: id }), [patch]);
}
