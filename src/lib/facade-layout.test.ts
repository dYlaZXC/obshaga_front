import { describe, expect, it } from "vitest";
import {
  BUILDING_GAP, DEPTH, FLOOR_H, layoutFacade, neighbour, paginate, PARAPET, project, PROJ, treeLayer, WIN_W, type FacadeApartment,
} from "./facade-layout";

/** floors 2..n, `perEntrance` apartments on each floor of each entrance */
function apartments(floors: number, entrances: number, perEntrance: number): FacadeApartment[] {
  const out: FacadeApartment[] = [];
  let n = 1;
  for (let e = 1; e <= entrances; e += 1)
    for (let f = 2; f <= floors; f += 1)
      for (let k = 0; k < perEntrance; k += 1) out.push({ id: `a${n}`, floor: f, entrance: e, number: n++ });
  return out;
}

describe("project", () => {
  it("draws height straight up and depth up and to the right", () => {
    expect(project(0, 0, 10)).toEqual({ x: 0, y: -10 });
    const back = project(0, 10, 0);
    expect(back.x).toBeGreaterThan(0);
    expect(back.y).toBeLessThan(0);
    expect(project(100, 0, 0).y).toBeCloseTo(100 * PROJ.slope);
  });
});

describe("layoutFacade", () => {
  const layout = layoutFacade([
    { id: "A", floors: 9, entrances: 3, apartments: apartments(9, 3, 3) },
    { id: "B", floors: 5, entrances: 1, apartments: apartments(5, 1, 2) },
  ]);
  const [a, b] = layout.buildings;

  it("draws one window per apartment", () => {
    expect(a.windows).toHaveLength(8 * 3 * 3);
    expect(b.windows).toHaveLength(4 * 2);
  });

  it("makes taller buildings higher by whole floors", () => {
    expect(a.height).toBe(9 * FLOOR_H + PARAPET);
    expect(a.height - b.height).toBe(4 * FLOOR_H);
  });

  it("puts higher floors above lower ones and keeps windows on the facade", () => {
    const h = (floor: number) => a.windows.find((w) => w.floor === floor)?.h ?? 0;
    expect(h(9)).toBeGreaterThan(h(2));
    for (const w of a.windows) {
      expect(w.u).toBeGreaterThanOrEqual(a.u);
      expect(w.u + WIN_W).toBeLessThanOrEqual(a.u + a.length);
      expect(w.h).toBeGreaterThanOrEqual(FLOOR_H);
      expect(w.h).toBeLessThan(a.height - PARAPET);
    }
  });

  it("places buildings left to right with a gap", () => {
    expect(b.u).toBe(a.u + a.length + BUILDING_GAP);
    expect(layout.site.u0).toBeLessThan(a.u);
    expect(layout.site.u1).toBeGreaterThan(b.u + b.length);
  });

  it("orders windows on a floor by entrance, then apartment number", () => {
    const row = a.windows.filter((w) => w.floor === 4).sort((p, q) => p.col - q.col);
    expect(row.map((w) => w.u)).toEqual([...row.map((w) => w.u)].sort((p, q) => p - q));
    expect(a.entrances.map((e) => e.n)).toEqual([1, 2, 3]);
  });

  it("fits the whole site and every roof inside the view", () => {
    const { x, y, width, height } = layout.view;
    const roof = project(a.u, DEPTH, a.height);
    const slabCorner = project(layout.site.u1, layout.site.w0, 0);
    for (const p of [roof, slabCorner]) {
      expect(p.x).toBeGreaterThanOrEqual(x);
      expect(p.x).toBeLessThanOrEqual(x + width);
      expect(p.y).toBeGreaterThanOrEqual(y);
      expect(p.y).toBeLessThanOrEqual(y + height);
    }
  });

  it("plants the same trees every time, none inside a building", () => {
    const again = layoutFacade([
      { id: "A", floors: 9, entrances: 3, apartments: apartments(9, 3, 3) },
      { id: "B", floors: 5, entrances: 1, apartments: apartments(5, 1, 2) },
    ]);
    expect(again.trees).toEqual(layout.trees);
    expect(layout.trees.length).toBeGreaterThan(5);
    for (const t of layout.trees) {
      const inside = layout.buildings.some((bx) => t.u > bx.u && t.u < bx.u + bx.length && t.w >= 0 && t.w <= DEPTH);
      expect(inside).toBe(false);
    }
  });
});

describe("treeLayer", () => {
  const { buildings } = layoutFacade([
    { id: "A", floors: 5, entrances: 1, apartments: apartments(5, 1, 2) },
    { id: "B", floors: 5, entrances: 1, apartments: apartments(5, 1, 2) },
  ]);
  const [a, b] = buildings;

  it("paints trees behind every building first and trees in front last", () => {
    expect(treeLayer(buildings, a.u + 10, DEPTH + 20)).toBe(-1);
    expect(treeLayer(buildings, a.u + 10, -30)).toBe(1);
  });

  it("paints a tree between buildings after the left one, before the right one", () => {
    expect(treeLayer(buildings, (a.u + a.length + b.u) / 2, DEPTH / 2)).toBe(0);
    expect(treeLayer(buildings, a.u - 20, DEPTH / 2)).toBe(-1);
  });
});

describe("neighbour", () => {
  const { windows } = layoutFacade([{ id: "A", floors: 4, entrances: 2, apartments: apartments(4, 2, 2) }]).buildings[0];
  const at = (floor: number, col: number) => windows.find((w) => w.floor === floor && w.col === col)!;

  it("moves along a floor and stops at its ends", () => {
    expect(neighbour(windows, at(3, 0), "ArrowRight")).toBe(at(3, 1));
    expect(neighbour(windows, at(3, 0), "ArrowLeft")).toBeNull();
  });

  it("moves between floors keeping the column", () => {
    expect(neighbour(windows, at(3, 2), "ArrowUp")).toBe(at(4, 2));
    expect(neighbour(windows, at(2, 2), "ArrowDown")).toBeNull();
  });

  it("ignores other keys", () => {
    expect(neighbour(windows, at(2, 0), "Enter")).toBeNull();
  });
});

describe("paginate", () => {
  const block = (id: string) => ({ id, floors: 9, entrances: 2, apartments: apartments(9, 2, 3) });
  const nine = Array.from({ length: 9 }, (_, i) => block(`b${i}`));
  const widthOf = (n: number) => layoutFacade(nine.slice(0, n)).view.width;

  it("keeps everything on one page when it fits", () => {
    expect(paginate(nine.slice(0, 2), widthOf(2))).toHaveLength(1);
  });

  it("evens pages out and keeps the order", () => {
    const pages = paginate(nine, widthOf(4));
    expect(pages.map((p) => p.length)).toEqual([3, 3, 3]);
    expect(pages.flat().map((b) => b.id)).toEqual(nine.map((b) => b.id));
  });

  it("never makes a page wider than allowed, except a single building", () => {
    for (const p of paginate(nine, widthOf(2))) expect(layoutFacade(p).view.width).toBeLessThanOrEqual(widthOf(2));
    expect(paginate(nine.slice(0, 3), 10).map((p) => p.length)).toEqual([1, 1, 1]);
  });
});
