"use client";

import { create } from "zustand";

export type ToastTone = "ok" | "error" | "info";

export interface Toast {
  id: number;
  text: string;
  tone: ToastTone;
}

const TOAST_MS = 3200;
let seq = 0;

interface ToastState {
  toasts: Toast[];
  push: (text: string, tone?: ToastTone) => void;
  dismiss: (id: number) => void;
}

export const useToasts = create<ToastState>()((set, get) => ({
  toasts: [],
  push: (text, tone = "ok") => {
    const id = ++seq;
    set({ toasts: [...get().toasts.slice(-2), { id, text, tone }] });
    setTimeout(() => get().dismiss(id), TOAST_MS);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

export const toast = (text: string, tone?: ToastTone): void => useToasts.getState().push(text, tone);
