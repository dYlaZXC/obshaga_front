"use client";

/**
 * Who is signed in. The tokens live in httpOnly cookies set by
 * /api/auth/* (see src/lib/server/auth.ts); the browser only learns the user.
 */
import { create } from "zustand";
import type { SessionUser } from "@/lib/auth-types";

type Status = "checking" | "signed-in" | "signed-out";

interface SessionState {
  status: Status;
  user: SessionUser | null;
  /** Asks the server whether the cookies still hold a session. */
  check: () => Promise<void>;
  /** null on success, else a message for the form. */
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const OFFLINE = "Нет связи с сервером. Проверьте интернет и попробуйте ещё раз";

export const useSession = create<SessionState>()((set) => ({
  status: "checking",
  user: null,
  check: async () => {
    try {
      const r = await fetch("/api/auth/me", { cache: "no-store" });
      const data = r.ok ? await r.json() : null;
      set(data?.user ? { status: "signed-in", user: data.user } : { status: "signed-out", user: null });
    } catch {
      set({ status: "signed-out", user: null });
    }
  },
  signIn: async (email, password) => {
    try {
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await r.json().catch(() => null);
      if (!r.ok || !data?.user) return data?.error ?? "Не удалось войти";
      set({ status: "signed-in", user: data.user });
      return null;
    } catch {
      return OFFLINE;
    }
  },
  signOut: async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    set({ status: "signed-out", user: null });
  },
}));
