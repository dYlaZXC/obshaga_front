"use client";

import { useSyncExternalStore } from "react";
import type { StatusFilter } from "./use-board-filters";

export type SceneTime = "day" | "evening";

export interface BuildingColors { front: string; side: string; roof: string; plinth: string; edge: string }

export interface SceneTheme {
  /** CSS background of the card: the sky. */
  sky: string;
  buildings: BuildingColors[];
  /** A window with nothing matching. */
  glass: string;
  /** Decorative windows on end walls and the lobby floor. */
  sideGlass: string;
  sill: string;
  door: string;
  lawn: string;
  lawnStripe: string;
  slabFront: string;
  slabSide: string;
  path: string;
  alley: string;
  crown: string;
  crownShade: string;
  trunk: string;
  shadow: string;
  lamp: string;
  floorBand: string;
  label: string;
  labelHot: string;
  /** Matching beds per window: 1 / 2 / 3+. */
  freeRamp: readonly [string, string, string];
  isGlowing: boolean;
}

/*
 * Ramps are validated (scripts/validate_palette.js --ordinal) against every
 * facade colour and the "nothing" glass of their scene:
 * day  #70a780 #1e8a5a #11603e on #ece4d4, #eedfce, #d6dde0 — light to dark;
 * evening #2f9d74 #52cf9c #aef2d2 on #3d4260, #4a4160, #5a4a39 — dark to light,
 * more free beds = brighter light in the window.
 */
export const SCENES: Record<SceneTime, SceneTheme> = {
  day: {
    sky: "linear-gradient(to bottom, #d9e6ec 0%, #eaeee9 55%, #f3efe6 100%)",
    buildings: [
      { front: "#ece4d4", side: "#d5c9b3", roof: "#c4b8a1", plinth: "#d9cfbd", edge: "#b8ac95" },
      { front: "#eedfce", side: "#d8c2a9", roof: "#c5ab8f", plinth: "#dcc8b2", edge: "#bca487" },
    ],
    glass: "#d6dde0",
    sideGlass: "#c3ccd0",
    sill: "#fbf8f2",
    door: "#7f8a8f",
    lawn: "#cfd8b6",
    lawnStripe: "#c6d0ab",
    slabFront: "#bba98a",
    slabSide: "#a8957a",
    path: "#efe9de",
    alley: "#e7e0d2",
    crown: "#93b287",
    crownShade: "#769c6c",
    trunk: "#8b7a63",
    shadow: "rgba(70, 60, 35, 0.14)",
    lamp: "#6f6a60",
    floorBand: "rgba(255, 255, 255, 0.55)",
    label: "#8a8478",
    labelHot: "#1d1b16",
    freeRamp: ["#70a780", "#1e8a5a", "#11603e"],
    isGlowing: false,
  },
  evening: {
    sky: "linear-gradient(to bottom, #161b33 0%, #2c2f55 45%, #5e4a6c 80%, #8a6670 100%)",
    buildings: [
      { front: "#3d4260", side: "#2e3249", roof: "#262a3d", plinth: "#34384f", edge: "#22263a" },
      { front: "#4a4160", side: "#383148", roof: "#2c2639", plinth: "#3e3652", edge: "#251f31" },
    ],
    glass: "#5a4a39",
    sideGlass: "#4a3f35",
    sill: "#2a2d40",
    door: "#e9c27a",
    lawn: "#2b3a38",
    lawnStripe: "#283634",
    slabFront: "#1f2430",
    slabSide: "#191d27",
    path: "#3b3f4e",
    alley: "#363a49",
    crown: "#2f4a42",
    crownShade: "#253c36",
    trunk: "#2b2626",
    shadow: "rgba(0, 0, 0, 0.22)",
    lamp: "#ffd58a",
    floorBand: "rgba(255, 255, 255, 0.10)",
    label: "#9a9bb5",
    labelHot: "#ffffff",
    freeRamp: ["#2f9d74", "#52cf9c", "#aef2d2"],
    isGlowing: true,
  },
};

/** Other status filters reuse their status hue in the same three steps. */
const HUE: Record<Exclude<StatusFilter, "all" | "free">, string> = {
  booked: "#3557d4", leaving: "#c98a12", busy: "#6f6a60", blocked: "#8b867c", debt: "#c2361f", dirty: "#7a5a17", repair: "#7a3fb0",
};

export function rampFor(status: StatusFilter, time: SceneTime): readonly string[] {
  const theme = SCENES[time];
  if (status === "all" || status === "free") return theme.freeRamp;
  const hue = HUE[status];
  return time === "day"
    ? [`color-mix(in oklab, ${hue} 62%, ${theme.buildings[0].front})`, hue, `color-mix(in oklab, ${hue} 72%, black)`]
    : [`color-mix(in oklab, ${hue} 75%, ${theme.glass})`, `color-mix(in oklab, ${hue} 70%, white)`, `color-mix(in oklab, ${hue} 35%, white)`];
}

const KEY = "dorm.scene-time";
const EVENT = "dorm:scene-time";

/** Day or evening, remembered on this device and shared by scene and legend. */
export function useSceneTime(): [SceneTime, (t: SceneTime) => void] {
  const time = useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVENT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => (window.localStorage.getItem(KEY) === "evening" ? "evening" : "day"),
    () => "day" as const,
  );
  const set = (t: SceneTime) => {
    window.localStorage.setItem(KEY, t);
    window.dispatchEvent(new Event(EVENT));
  };
  return [time, set];
}
