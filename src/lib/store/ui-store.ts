"use client";

import { create } from "zustand";

/** Global dialogs, so any screen (board, chat, palette) can start an action. */
export type DialogState =
  | { kind: "pay"; stayId: string }
  | { kind: "extend"; stayId: string }
  | { kind: "move"; stayId: string }
  | { kind: "evict"; stayId: string }
  | { kind: "checkin"; bedId: string | null; mode: "checkin" | "book"; from?: string; until?: string | null }
  | { kind: "block"; bedId: string }
  | { kind: "apartment"; apartmentId: string }
  | { kind: "editResident"; residentId: string }
  | { kind: "voidPayment"; paymentId: string }
  | null;

interface UiState {
  dialog: DialogState;
  isPaletteOpen: boolean;
  isNotificationsOpen: boolean;
  open: (d: Exclude<DialogState, null>) => void;
  close: () => void;
  setPalette: (open: boolean) => void;
  setNotifications: (open: boolean) => void;
}

export const useUi = create<UiState>()((set) => ({
  dialog: null,
  isPaletteOpen: false,
  isNotificationsOpen: false,
  open: (dialog) => set({ dialog, isPaletteOpen: false, isNotificationsOpen: false }),
  close: () => set({ dialog: null }),
  setPalette: (isPaletteOpen) => set({ isPaletteOpen }),
  setNotifications: (isNotificationsOpen) => set({ isNotificationsOpen }),
}));
