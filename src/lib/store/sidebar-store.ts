"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface SidebarState {
  isCollapsed: boolean;
  toggle: () => void;
}

/** Desktop sidebar: full or icons only. Remembered per browser. */
export const useSidebar = create<SidebarState>()(
  persist(
    (set) => ({
      isCollapsed: false,
      toggle: () => set((s) => ({ isCollapsed: !s.isCollapsed })),
    }),
    { name: "dorm.sidebar", storage: createJSONStorage(() => localStorage), version: 1 },
  ),
);
