"use client";

import { useCallback, useRef } from "react";
import type { Result } from "@/lib/store/dorm-store";
import { toast } from "@/lib/store/toast-store";
import { useUi } from "@/lib/store/ui-store";

/**
 * Runs a store action, shows the outcome, closes the dialog on success.
 * A second click while the server is still answering is ignored, so a slow
 * network cannot check a resident in twice.
 */
export function useRun(): (action: () => Result | Promise<Result>, success: string) => Promise<boolean> {
  const close = useUi((s) => s.close);
  const isBusy = useRef(false);
  return useCallback(
    async (action, success) => {
      if (isBusy.current) return false;
      isBusy.current = true;
      try {
        const res = await action();
        if (res.ok) {
          toast(success, "ok");
          close();
          return true;
        }
        toast(res.error, "error");
        return false;
      } finally {
        isBusy.current = false;
      }
    },
    [close],
  );
}
