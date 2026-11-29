/**
 * Static scenery for the "Здание" view: the lawn slab, paths, trees, lamps and
 * the shell of each building (walls, roof, doors). Nothing here is
 * interactive — windows and pins live in BuildingFacade.
 */
import {
  DEPTH, FLOOR_H, groundPoints, PARAPET, project, PROJ, shadowPoints, SLAB, WIN_H,
  type BuildingBox, type FacadeLayout, type Tree,
} from "@/lib/facade-layout";
import type { BuildingColors, SceneTheme } from "./facade-theme";

type P = [u: number, w: number, h: number];
const pts = (...ps: P[]) => ps.map(([u, w, h]) => project(u, w, h)).map((p) => `${p.x},${p.y}`).join(" ");

/** SVG transform that maps local (u, -h) onto the facade plane w = 0. */
export const FRONT = `matrix(1 ${PROJ.slope} 0 1 0 0)`;
/** Same for an end wall at u = u0: local (w, -h). */
const sideMatrix = (u0: number) => {
  const o = project(u0, 0, 0);
  return `matrix(${PROJ.sx} ${PROJ.sy} 0 1 ${o.x} ${o.y})`;
};

type BoxProps = { u: number; w: number; h: number; l: number; d: number; t: number; front: string; side: string; top: string; edge?: string };

/** An axis-aligned block: front face, right side, top. */
function Block({ u, w, h, l, d, t, front, side, top, edge }: BoxProps) {
  const stroke = edge ? { stroke: edge, strokeWidth: 0.6, strokeLinejoin: "round" as const } : {};
  return (
    <g {...stroke}>
      <polygon points={pts([u + l, w, h], [u + l, w + d, h], [u + l, w + d, h + t], [u + l, w, h + t])} fill={side} />
      <polygon points={pts([u, w, h + t], [u + l, w, h + t], [u + l, w + d, h + t], [u, w + d, h + t])} fill={top} />
      <polygon points={pts([u, w, h], [u + l, w, h], [u + l, w, h + t], [u, w, h + t])} fill={front} />
    </g>
  );
}

export function SceneGround({ layout, theme }: { layout: FacadeLayout; theme: SceneTheme }) {
  const { site, buildings } = layout;
  const stripes = [];
  for (let u = site.u0; u < site.u1; u += 56) stripes.push(u);
  const alley = { w0: site.w0 + 22, w1: site.w0 + 38 };

  return (
    <g>
      <Block u={site.u0} w={site.w0} h={-SLAB} l={site.u1 - site.u0} d={site.w1 - site.w0} t={SLAB}
        front={theme.slabFront} side={theme.slabSide} top={theme.lawn} />
      <g clipPath="url(#facade-site)">
        {stripes.map((u) => (
          <polygon key={u} points={groundPoints({ u0: u, u1: u + 28, w0: site.w0, w1: site.w1 })} fill={theme.lawnStripe} />
        ))}
        {buildings.map((b) => <polygon key={`sh-${b.id}`} points={shadowPoints(b)} fill={theme.shadow} />)}
        <polygon points={groundPoints({ u0: site.u0, u1: site.u1, ...alley })} fill={theme.alley} />
        {buildings.map((b) => (
          <g key={b.id} fill={theme.path}>
            <polygon points={groundPoints({ u0: b.u - 12, u1: b.u + b.length + 12, w0: -16, w1: 0 })} />
            {b.entrances.map((e) => (
              <polygon key={e.n} points={groundPoints({ u0: e.u - 7, u1: e.u + 7, w0: alley.w1, w1: -16 })} />
            ))}
          </g>
        ))}
      </g>
      <defs>
        <clipPath id="facade-site"><polygon points={groundPoints(site)} /></clipPath>
      </defs>
    </g>
  );
}

export function SceneTree({ tree, theme }: { tree: Tree; theme: SceneTheme }) {
  const base = project(tree.u, tree.w, 0);
  const trunkH = tree.r * 1.1;
  const cy = base.y - trunkH - tree.r * 0.7;
  return (
    <g>
      <ellipse cx={base.x + 3} cy={base.y} rx={tree.r * 0.9} ry={tree.r * 0.32} fill={theme.shadow} />
      <line x1={base.x} y1={base.y} x2={base.x} y2={cy} stroke={theme.trunk} strokeWidth={2} strokeLinecap="round" />
      <circle cx={base.x} cy={cy} r={tree.r} fill={theme.crownShade} />
      <circle cx={base.x - tree.r * 0.22} cy={cy - tree.r * 0.2} r={tree.r * 0.78} fill={theme.crown} />
    </g>
  );
}

export function SceneLamp({ u, w, theme }: { u: number; w: number; theme: SceneTheme }) {
  const base = project(u, w, 0);
  const top = base.y - 30;
  return (
    <g>
      {theme.isGlowing && <circle cx={base.x} cy={top} r={14} fill={theme.lamp} opacity={0.22} filter="url(#facade-glow)" />}
      <line x1={base.x} y1={base.y} x2={base.x} y2={top} stroke={theme.isGlowing ? "#14161f" : theme.lamp} strokeWidth={1.4} />
      <circle cx={base.x} cy={top} r={2.4} fill={theme.isGlowing ? theme.lamp : "#efe9de"} stroke={theme.isGlowing ? "none" : theme.lamp} strokeWidth={0.8} />
    </g>
  );
}

/** Walls and roof, drawn under the windows. */
export function BuildingShell({ b, colors, theme }: { b: BuildingBox; colors: BuildingColors; theme: SceneTheme }) {
  const u1 = b.u + b.length;
  const sideWins = b.floorH.filter((f) => f.floor > 1);
  return (
    <g>
      <Block u={b.u} w={0} h={0} l={b.length} d={DEPTH} t={b.height} front={colors.front} side={colors.side} top={colors.roof} edge={colors.edge} />
      {/* lobby floor, a darker plinth on both visible walls */}
      <Block u={b.u} w={0} h={0} l={b.length} d={DEPTH} t={FLOOR_H} front={colors.plinth} side={colors.edge} top={colors.plinth} />
      {/* roof: parapet edge and a lift housing above every entrance */}
      <polygon points={pts([b.u + 4, 4, b.height], [u1 - 4, 4, b.height], [u1 - 4, DEPTH - 4, b.height], [b.u + 4, DEPTH - 4, b.height])}
        fill={colors.edge} opacity={0.35} />
      {b.entrances.map((e) => (
        <Block key={e.n} u={e.u - 11} w={DEPTH * 0.3} h={b.height} l={22} d={20} t={11} front={colors.front} side={colors.side} top={colors.roof} edge={colors.edge} />
      ))}
      {/* end wall: floor lines and plain windows */}
      <g transform={sideMatrix(u1)}>
        {sideWins.map((f) => (
          <g key={f.floor}>
            <line x1={0} x2={DEPTH} y1={-(f.h - FLOOR_H / 2)} y2={-(f.h - FLOOR_H / 2)} stroke={colors.edge} strokeWidth={0.5} opacity={0.6} />
            {[0.22, 0.6].map((k) => (
              <rect key={k} x={DEPTH * k} y={-(f.h + WIN_H / 2)} width={12} height={WIN_H} rx={1} fill={theme.sideGlass} />
            ))}
          </g>
        ))}
      </g>
      <g transform={FRONT}>
        <line x1={b.u} x2={u1} y1={-(b.height - PARAPET + 2)} y2={-(b.height - PARAPET + 2)} stroke={colors.edge} strokeWidth={1} />
        <line x1={b.u} x2={u1} y1={-FLOOR_H} y2={-FLOOR_H} stroke={colors.edge} strokeWidth={1} />
      </g>
    </g>
  );
}

/** Doors, number plates and canopies: drawn over the facade. */
export function BuildingEntrances({ b, colors, theme }: { b: BuildingBox; colors: BuildingColors; theme: SceneTheme }) {
  return (
    <g>
      <g transform={FRONT}>
        {b.entrances.map((e) => (
          <g key={e.n}>
            <rect x={e.u - 6} y={-16} width={12} height={16} rx={1} fill={theme.door} />
            <line x1={e.u} x2={e.u} y1={-16} y2={0} stroke={colors.edge} strokeWidth={0.6} />
            {/* lobby glazing either side of the door */}
            <rect x={e.u - 26} y={-15} width={14} height={9} rx={1} fill={theme.sideGlass} />
            <rect x={e.u + 12} y={-15} width={14} height={9} rx={1} fill={theme.sideGlass} />
          </g>
        ))}
      </g>
      {b.entrances.map((e) => (
        <g key={e.n}>
          <Block u={e.u - 11} w={-9} h={17} l={22} d={9} t={2.5} front={colors.edge} side={colors.edge} top={colors.roof} />
          <EntrancePlate u={e.u} n={e.n} />
        </g>
      ))}
    </g>
  );
}

function EntrancePlate({ u, n }: { u: number; n: number }) {
  const p = project(u, 0, 22.5);
  return (
    <g>
      <circle cx={p.x} cy={p.y} r={3.9} fill="#2a5aa8" />
      <text x={p.x} y={p.y} dy="0.34em" textAnchor="middle" className="fill-white text-[5.5px] font-semibold">{n}</text>
    </g>
  );
}

/** Shared filter for anything that glows in the evening. */
export function SceneDefs() {
  return (
    <defs>
      <filter id="facade-glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3.2" />
      </filter>
    </defs>
  );
}
