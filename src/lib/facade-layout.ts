/**
 * Geometry for the "Здание" view: the property drawn as a small site model.
 * Buildings stand on a lawn slab in a parallel two-point view — the long
 * facade faces the viewer, the right end wall recedes. One window per
 * apartment on the facade.
 *
 * World coordinates: u runs along the facades (left → right), w is depth
 * (0 = facade line, larger = further back), h is height above the ground.
 * `project` turns them into SVG user units. Pure numbers — the component
 * only paints them.
 */

export const WIN_W = 16;
export const WIN_H = 13;
export const COL_GAP = 6;
export const ENTRANCE_GAP = 18;
export const FLOOR_H = 22;
export const PAD_X = 14;
/** Room for the parapet above the top floor. */
export const PARAPET = 10;
/** How deep a building is, front to back. */
export const DEPTH = 64;
export const BUILDING_GAP = 110;
/** The lawn around the buildings. */
export const SITE = { front: 72, back: 74, side: 92 } as const;
export const SLAB = 14;
/** Space above the tallest roof for the building pins. */
export const PIN_SPACE = 78;

/** Facade slopes gently down to the right; depth goes up and to the right. */
export const PROJ = { slope: 0.14, sx: 0.78, sy: -0.42 } as const;

export interface Point { x: number; y: number }

export function project(u: number, w: number, h: number): Point {
  return { x: u + PROJ.sx * w, y: PROJ.slope * u + PROJ.sy * w - h };
}

export interface FacadeApartment {
  id: string;
  floor: number;
  entrance: number;
  number: number;
}

export interface FacadeBuildingInput {
  id: string;
  floors: number;
  entrances: number;
  apartments: FacadeApartment[];
}

export interface WindowBox {
  aptId: string;
  floor: number;
  /** Position within its floor, left to right across all entrances. */
  col: number;
  /** Left edge along the facade. */
  u: number;
  /** Bottom edge above the ground. */
  h: number;
}

export interface BuildingBox {
  id: string;
  u: number;
  length: number;
  height: number;
  floors: number;
  windows: WindowBox[];
  /** Centre of each entrance along the facade, for doors and roof housings. */
  entrances: { n: number; u: number }[];
  /** Middle of each floor, for floor numbers and the hover band. */
  floorH: { floor: number; h: number }[];
}

export interface Tree {
  u: number;
  w: number;
  r: number;
  /** Paint after building #layer (-1 = before all buildings). */
  layer: number;
}

export interface Box2 { u0: number; u1: number; w0: number; w1: number }

export interface FacadeLayout {
  buildings: BuildingBox[];
  site: Box2;
  trees: Tree[];
  lamps: { u: number; w: number }[];
  view: { x: number; y: number; width: number; height: number };
}

/** Windows per floor in each entrance: the widest floor decides the facade. */
function columnsPerEntrance(b: FacadeBuildingInput): number {
  const counts = new Map<string, number>();
  for (const a of b.apartments) counts.set(`${a.floor}|${a.entrance}`, (counts.get(`${a.floor}|${a.entrance}`) ?? 0) + 1);
  return Math.max(1, ...counts.values());
}

const entranceWidth = (cols: number) => cols * WIN_W + (cols - 1) * COL_GAP;

function layoutBuilding(b: FacadeBuildingInput, u: number): BuildingBox {
  const ew = entranceWidth(columnsPerEntrance(b));
  const entranceU = (e: number) => u + PAD_X + (e - 1) * (ew + ENTRANCE_GAP);
  const sillH = (floor: number) => (floor - 1) * FLOOR_H + (FLOOR_H - WIN_H) / 2;

  const byFloor = new Map<number, FacadeApartment[]>();
  for (const a of b.apartments) byFloor.set(a.floor, [...(byFloor.get(a.floor) ?? []), a]);
  const windows: WindowBox[] = [];
  for (const [floor, apts] of byFloor) {
    const sorted = [...apts].sort((p, q) => p.entrance - q.entrance || p.number - q.number);
    const seen = new Map<number, number>();
    sorted.forEach((a, col) => {
      const k = seen.get(a.entrance) ?? 0;
      seen.set(a.entrance, k + 1);
      windows.push({ aptId: a.id, floor, col, u: entranceU(a.entrance) + k * (WIN_W + COL_GAP), h: sillH(floor) });
    });
  }

  return {
    id: b.id,
    u,
    length: PAD_X * 2 + b.entrances * ew + (b.entrances - 1) * ENTRANCE_GAP,
    height: b.floors * FLOOR_H + PARAPET,
    floors: b.floors,
    windows,
    entrances: Array.from({ length: b.entrances }, (_, i) => ({ n: i + 1, u: entranceU(i + 1) + ew / 2 })),
    floorH: Array.from({ length: b.floors }, (_, i) => ({ floor: i + 1, h: i * FLOOR_H + FLOOR_H / 2 })),
  };
}

/** Small deterministic PRNG, so the trees stay put between renders. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/**
 * Which building a tree is painted after. Behind every building: first.
 * In front of the facades: last. Between buildings: after those on its left
 * (their end walls face it) and before those on its right.
 */
export function treeLayer(buildings: readonly BuildingBox[], u: number, w: number): number {
  if (w >= DEPTH) return -1;
  if (w < 0) return buildings.length - 1;
  return buildings.filter((b) => b.u + b.length <= u).length - 1;
}

function plantTrees(buildings: BuildingBox[], site: Box2): Tree[] {
  const rand = rng(7);
  const spots: { u: number; w: number }[] = [];
  // a row along the back
  for (let u = site.u0 + 22; u < site.u1 - 16; u += 30 + rand() * 16) {
    if (rand() < 0.12) continue;
    spots.push({ u, w: DEPTH + 22 + rand() * (SITE.back - 34) });
  }
  // clumps in the gaps between buildings and at both ends
  const gaps: [number, number][] = [];
  const first = buildings[0];
  const last = buildings[buildings.length - 1];
  if (first && last) {
    gaps.push([site.u0 + 14, first.u - 22]);
    buildings.slice(1).forEach((b, i) => gaps.push([buildings[i].u + buildings[i].length + 20, b.u - 20]));
    gaps.push([last.u + last.length + 24, site.u1 - 14]);
  }
  for (const [a, b] of gaps) {
    const n = Math.max(0, Math.floor((b - a) / 30));
    for (let k = 0; k < n; k += 1) {
      const u = a + ((k + 0.5) * (b - a)) / n + (rand() - 0.5) * 8;
      spots.push({ u, w: 6 + rand() * (DEPTH - 6) });
    }
  }
  // the front corners, clear of every facade
  for (const [a, b] of [gaps[0], gaps[gaps.length - 1]].filter(Boolean)) {
    for (let u = a + 6; u < b; u += 26) spots.push({ u, w: -SITE.front + 18 + rand() * 22 });
  }

  return spots
    .map((s) => ({ ...s, r: 8 + rand() * 6, layer: treeLayer(buildings, s.u, s.w) }))
    .sort((p, q) => p.layer - q.layer || q.w - p.w);
}

export function layoutFacade(input: readonly FacadeBuildingInput[]): FacadeLayout {
  let u = 0;
  const buildings = input.map((b) => {
    const box = layoutBuilding(b, u);
    u += box.length + BUILDING_GAP;
    return box;
  });
  const end = buildings.length ? u - BUILDING_GAP : 0;
  const site: Box2 = { u0: -SITE.side, u1: end + SITE.side, w0: -SITE.front, w1: DEPTH + SITE.back };

  const corners = [
    ...[site.u0, site.u1].flatMap((cu) => [site.w0, site.w1].flatMap((cw) => [project(cu, cw, 0), project(cu, cw, -SLAB)])),
    ...buildings.flatMap((b) => [project(b.u, DEPTH, b.height), project(b.u + b.length, DEPTH, b.height), project(b.u, 0, b.height)]),
  ];
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const pad = 10;
  const top = Math.min(...ys) - PIN_SPACE;
  const left = Math.min(...xs) - pad;

  const lampUs = [...new Set(buildings.flatMap((b) => [b.u - 30, b.u + b.length + 30]))];

  return {
    buildings,
    site,
    trees: plantTrees(buildings, site),
    lamps: lampUs.map((lu) => ({ u: lu, w: -SITE.front + 30 })),
    view: { x: left, y: top, width: Math.max(...xs) + pad - left, height: Math.max(...ys) + pad - top },
  };
}

/**
 * Split buildings into pages that each fit `maxWidth` user units, keeping
 * their order. Uses as few pages as greedy packing needs, then evens the
 * page sizes out (9 buildings → 3·3·3, not 4·4·1) when that still fits.
 * A building too wide on its own still gets a page.
 */
export function paginate<T extends FacadeBuildingInput>(input: readonly T[], maxWidth: number): T[][] {
  const fits = (group: readonly T[]) => group.length <= 1 || layoutFacade(group).view.width <= maxWidth;
  const greedy: T[][] = [];
  for (const b of input) {
    const cur = greedy[greedy.length - 1];
    if (cur && fits([...cur, b])) cur.push(b);
    else greedy.push([b]);
  }
  const k = greedy.length;
  if (k <= 1) return greedy;
  const even: T[][] = [];
  let at = 0;
  for (let i = 0; i < k; i += 1) {
    const size = Math.floor(input.length / k) + (i < input.length % k ? 1 : 0);
    even.push(input.slice(at, at + size));
    at += size;
  }
  return even.every(fits) ? even : greedy;
}

/** Arrow-key neighbour inside one building: ←/→ along a floor, ↑/↓ between floors. */
export function neighbour(windows: readonly WindowBox[], from: WindowBox, key: string): WindowBox | null {
  if (key === "ArrowLeft" || key === "ArrowRight") {
    const step = key === "ArrowRight" ? 1 : -1;
    return windows.find((w) => w.floor === from.floor && w.col === from.col + step) ?? null;
  }
  if (key === "ArrowUp" || key === "ArrowDown") {
    const floors = [...new Set(windows.map((w) => w.floor))].sort((a, b) => a - b);
    const next = floors[floors.indexOf(from.floor) + (key === "ArrowUp" ? 1 : -1)];
    if (next === undefined) return null;
    const row = windows.filter((w) => w.floor === next);
    return row.find((w) => w.col === from.col) ?? row[row.length - 1] ?? null;
  }
  return null;
}

/** Ground-plane polygon (h = 0) as an SVG points string. */
export function groundPoints(b: Box2, h = 0): string {
  return [project(b.u0, b.w0, h), project(b.u1, b.w0, h), project(b.u1, b.w1, h), project(b.u0, b.w1, h)]
    .map((p) => `${p.x},${p.y}`)
    .join(" ");
}

/**
 * A building's shadow on the ground: the footprint swept away from a sun
 * in front and to the right (convex hull of footprint and its offset).
 */
export function shadowPoints(b: BuildingBox): string {
  const du = -0.42 * b.height;
  const dw = 0.3 * b.height;
  const u0 = b.u;
  const u1 = b.u + b.length;
  const pts = [[u0, 0], [u1, 0], [u1, DEPTH], [u1 + du, DEPTH + dw], [u0 + du, DEPTH + dw], [u0 + du, dw]];
  return pts.map(([pu, pw]) => project(pu, pw, 0)).map((p) => `${p.x},${p.y}`).join(" ");
}
