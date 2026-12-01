/**
 * An evening dorm building, as the app's "Здание" view draws it: windows with
 * free beds glow green, lived-in ones are warm, empty ones dark. Decorative.
 */
const FLOORS = 6;
const COLS = 8;
const W = 200;
const H = 168;
const X0 = 46;
const Y0 = 66;
/** The side wall recedes up and to the right. */
const DX = 54;
const DY = -26;
const WIN_W = 14;
const WIN_H = 12;

/** Which windows have free beds (g), people at home (w) or nobody (.). */
const PATTERN = [
  "wwgw.wwg",
  "w.wwgww.",
  "gwww.wgw",
  "ww.gwwww",
  "wgww.w.w",
  "w.wwwgww",
];

const LIGHT = { g: "#52cf9c", w: "#f2c46d", ".": "#2b3142" } as const;

/** `hasSky={false}` when the section behind already paints the night. */
export function FacadeArt({ className, hasSky = true }: { className?: string; hasSky?: boolean }) {
  const floorH = (H - 34) / FLOORS;
  const colW = (W - 24) / COLS;
  return (
    <svg viewBox="0 0 320 250" preserveAspectRatio="xMidYMax meet" className={className} aria-hidden>
      <defs>
        <linearGradient id="fa-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#141a28" />
          <stop offset="1" stopColor="#2a3350" />
        </linearGradient>
        <filter id="fa-glow" x="-1" y="-1" width="3" height="3">
          <feGaussianBlur stdDeviation="3.2" />
        </filter>
      </defs>
      {hasSky && <rect width="320" height="250" fill="url(#fa-sky)" />}
      {[[30, 24], [92, 14], [180, 30], [262, 18], [288, 52], [140, 46], [228, 60]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 ? 0.9 : 1.3} fill="#e8ecf8" className="motion-safe:animate-twinkle" style={{ animationDelay: `${i * 0.7}s` }} />
      ))}
      <circle cx="268" cy="34" r="11" fill="#f3efe6" opacity="0.9" />
      <circle cx="273" cy="30" r="10" fill="#1a2132" />

      {/* ground */}
      <path d={`M0 ${Y0 + H + 4} L320 ${Y0 + H - 22} L320 250 L0 250 Z`} fill="#1d2433" />

      {/* roof, side wall, front wall */}
      <path d={`M${X0} ${Y0} L${X0 + W} ${Y0} L${X0 + W + DX} ${Y0 + DY} L${X0 + DX} ${Y0 + DY} Z`} fill="#4a4f60" />
      <path d={`M${X0 + W} ${Y0} L${X0 + W + DX} ${Y0 + DY} L${X0 + W + DX} ${Y0 + H + DY} L${X0 + W} ${Y0 + H} Z`} fill="#30364a" />
      <rect x={X0} y={Y0} width={W} height={H} fill="#3b4156" />

      {PATTERN.map((row, f) =>
        [...row].map((c, i) => {
          const x = X0 + 12 + i * colW + (colW - WIN_W) / 2;
          const y = Y0 + 10 + f * floorH + (floorH - WIN_H) / 2;
          const fill = LIGHT[c as keyof typeof LIGHT];
          return (
            <g key={`${f}-${i}`}>
              {c === "g" && <rect x={x - 2} y={y - 2} width={WIN_W + 4} height={WIN_H + 4} rx="3" fill={fill} opacity="0.75" filter="url(#fa-glow)" />}
              <rect x={x} y={y} width={WIN_W} height={WIN_H} rx="1.5" fill={fill} opacity={c === "." ? 1 : 0.95} />
              <rect x={x} y={y + WIN_H - 1.5} width={WIN_W} height="1.5" fill="#1b1a16" opacity="0.25" />
            </g>
          );
        }),
      )}

      {/* entrances */}
      {[0.3, 0.7].map((k) => {
        const x = X0 + W * k - 9;
        return (
          <g key={k}>
            <rect x={x} y={Y0 + H - 22} width="18" height="22" rx="2" fill="#f2c46d" opacity="0.9" />
            <rect x={x - 4} y={Y0 + H - 26} width="26" height="4" rx="1" fill="#22283a" />
          </g>
        );
      })}

      {/* trees and a lamp */}
      {[[22, 214, 16], [298, 196, 13], [262, 214, 18]].map(([x, y, r], i) => (
        <g key={i}>
          <rect x={x - 1.5} y={y} width="3" height="16" fill="#151a26" />
          <circle cx={x} cy={y - r * 0.4} r={r} fill="#1f3a33" />
        </g>
      ))}
      <rect x="14" y="170" width="2" height="44" fill="#151a26" />
      <circle cx="15" cy="169" r="9" fill="#f2c46d" opacity="0.35" filter="url(#fa-glow)" />
      <circle cx="15" cy="169" r="2.6" fill="#f8dc9c" />
    </svg>
  );
}
