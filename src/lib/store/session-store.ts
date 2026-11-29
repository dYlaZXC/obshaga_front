"use client";

/**
 * Who is signed in. The browser signs in with Django directly and keeps its
 * tokens (see src/lib/live/django.ts).
 */
import { create } from "zustand";
import type { SessionUser } from "@/lib/auth-types";
import { currentUser, signInWithPassword, signOutEverywhere } from "@/lib/live/django";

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

export const useSession = create<SessionState>()((set) => ({
  status: "checking",
  user: null,
  check: async () => {
    const user = await currentUser();
    // offline: show sign-in; the refresh token is kept, so a reload later resumes the session
    set(user && user !== "offline" ? { status: "signed-in", user } : { status: "signed-out", user: null });
  },
  signIn: async (email, password) => {
    const r = await signInWithPassword(email, password);
    if (!r.ok) return r.error;
    set({ status: "signed-in", user: r.user });
    return null;
  },
  signOut: async () => {
    await signOutEverywhere();
    set({ status: "signed-out", user: null });
  },
}));
