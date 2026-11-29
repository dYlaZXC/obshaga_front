"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { cn } from "@/lib/cn";
import type { BedView } from "@/lib/domain/selectors";
import {
  BUILDING_GAP, DEPTH, FLOOR_H, layoutFacade, neighbour, paginate, project, PROJ, WIN_H, WIN_W, type BuildingBox, type WindowBox,
} from "@/lib/facade-layout";
import { can } from "@/lib/permissions";
import { useDorm } from "@/lib/store/dorm-store";
import { useUi } from "@/lib/store/ui-store";
import { ApartmentHovercard, useHovercard } from "./ApartmentHovercard";
import { BuildingStrip, PageArrow, TimeToggle } from "./FacadeControls";
import { BuildingEntrances, BuildingShell, FRONT, SceneDefs, SceneGround, SceneLamp, SceneTree } from "./FacadeScene";
import { rampFor, SCENES, useSceneTime, type SceneTheme, type SceneTime } from "./facade-theme";
import { describeApartment } from "./FloorGrid";
import type { StatusFilter } from "./use-board-filters";

/** Windows never drawn smaller than this (≈14 px wide); the card scrolls instead. */
const MIN_SCALE = 0.9;
/** Pages are packed so the model fits at this scale. */
const PAGE_SCALE = 1;
const MAX_SCALE = 2.4;

/** Size of an element's box, kept up to date. */
function useSize<T extends HTMLElement>(): [React.RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size];
}

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

type Props = {
  isMatch: (b: BedView) => boolean;
  isFiltered: boolean;
  status: StatusFilter;
  /** Open the plan of one building. */
  onOpenBuilding: (buildingId: string) => void;
};

/**
 * "Здание": the property as a small site model — every building on one lawn,
 * one window per apartment. A window lights up by how many beds in it match
 * the board's filters — with no filter, how many are free right now.
 */
export function BuildingFacade({ isMatch, isFiltered, status, onOpenBuilding }: Props) {
  const { data, idx, today } = useDormData();
  const role = useDorm((s) => s.role);
  const openSheet = useUi((s) => s.open);
  const card = useHovercard();
  const [time, setTime] = useSceneTime();
  const theme = SCENES[time];
  const [hotAptId, setHotAptId] = useState<string | null>(null);
  const [focusAptId, setFocusAptId] = useState<string | null>(null);
  const [tabAptId, setTabAptId] = useState<string | null>(null);

  const bedsByApt = useMemo(() => {
    const m = new Map<string, BedView[]>();
    for (const b of idx.beds) m.set(b.apartment.id, [...(m.get(b.apartment.id) ?? []), b]);
    return m;
  }, [idx.beds]);

  const inputs = useMemo(
    () =>
      data.buildings.map((b) => ({
        id: b.id,
        floors: b.floors,
        entrances: b.entrances,
        apartments: data.apartments.filter((a) => a.buildingId === b.id),
      })),
    [data.buildings, data.apartments],
  );

  // As many buildings per page as fit the card at a comfortable size; the rest
  // go to the next pages (arrows / the building strip switch between them).
  const [frame, size] = useSize<HTMLDivElement>();
  const pages = useMemo(() => paginate(inputs, size.w > 0 ? size.w / PAGE_SCALE : Infinity), [inputs, size.w]);
  const [pageIdx, setPageIdx] = useState(0);
  const current = Math.min(pageIdx, pages.length - 1);
  const layout = useMemo(() => layoutFacade(pages[current] ?? []), [pages, current]);

  // "lit" = beds that answer the question: free now, or whatever the filters ask
  const lit = (b: BedView) => isMatch(b) && (isFiltered || b.status === "free");
  const litByApt = new Map([...bedsByApt].map(([id, beds]) => [id, beds.filter(lit).length]));
  const ramp = rampFor(status, time);
  const fillOf = (n: number) => (n <= 0 ? theme.glass : ramp[Math.min(n, 3) - 1]);

  const isLg = useMedia("(min-width: 1024px)");
  const v = layout.view;
  // Never smaller than MIN_SCALE across (it scrolls instead); on lg it also fits the height.
  const fitW = Math.max(MIN_SCALE, size.w / v.width);
  const scale = Math.min(MAX_SCALE, isLg && size.h > 0 ? Math.min(fitW, (size.h - 16) / v.height) : fitW);
  const boxW = v.width * scale;
  const boxH = v.height * scale;

  const goTo = (i: number) => {
    card.close();
    setHotAptId(null);
    setTabAptId(null);
    setPageIdx(Math.max(0, Math.min(pages.length - 1, i)));
  };
  const freeByBuilding = new Map(data.buildings.map((b) => [b.id, 0]));
  for (const b of idx.beds) if (lit(b)) freeByBuilding.set(b.building.id, (freeByBuilding.get(b.building.id) ?? 0) + 1);
  const totalByBuilding = new Map(data.buildings.map((b) => [b.id, idx.countsByBuilding.get(b.id)?.total ?? 0]));

  const first = layout.buildings[0];
  const firstAptId = first?.windows.find((w) => w.floor === first.floors)?.aptId;
  const tabbable = tabAptId ?? firstAptId;
  const hotBeds = hotAptId ? bedsByApt.get(hotAptId) : undefined;
  const hotWindow = hotAptId ? layout.buildings.flatMap((b) => b.windows).find((w) => w.aptId === hotAptId) : undefined;
  const last = layout.buildings.length - 1;

  const open = (aptId: string) => {
    card.close();
    openSheet({ kind: "apartment", apartmentId: aptId });
  };
  const onKey = (e: KeyboardEvent<SVGElement>, windows: WindowBox[], w: WindowBox) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open(w.aptId);
      return;
    }
    const next = neighbour(windows, w, e.key);
    if (!next) return;
    e.preventDefault();
    setTabAptId(next.aptId);
    document.getElementById(`win-${next.aptId}`)?.focus();
  };

  const windowLayer = (bx: BuildingBox) => {
    const hotFloor = hotWindow && bx.windows.includes(hotWindow) ? hotWindow.floor : null;
    return (
      <g transform={FRONT}>
        {hotFloor !== null && (
          <rect x={bx.u} y={-(hotFloor * FLOOR_H)} width={bx.length} height={FLOOR_H} fill={theme.floorBand} className="pointer-events-none" />
        )}
        {bx.floorH.filter((f) => f.floor > 1).map((f) => (
          <text key={f.floor} x={bx.u - 7} y={-f.h} dy="0.32em" textAnchor="end"
            className={cn("tnum text-[9px]", f.floor === hotFloor && "font-bold")}
            fill={f.floor === hotFloor ? theme.labelHot : theme.label}>{f.floor}</text>
        ))}
        {theme.isGlowing && (
          <g filter="url(#facade-glow)" className="pointer-events-none">
            {bx.windows.filter((w) => (litByApt.get(w.aptId) ?? 0) > 0).map((w) => (
              <rect key={w.aptId} x={w.u - 2} y={-(w.h + WIN_H) - 2} width={WIN_W + 4} height={WIN_H + 4}
                fill={fillOf(litByApt.get(w.aptId) ?? 0)} opacity={0.7} />
            ))}
          </g>
        )}
        {bx.windows.map((w) => {
          const n = litByApt.get(w.aptId) ?? 0;
          const beds = bedsByApt.get(w.aptId) ?? [];
          const isHot = hotAptId === w.aptId && card.anchor !== null;
          const isFocused = focusAptId === w.aptId;
          return (
            <g key={w.aptId}>
              <rect x={w.u - 1} y={-w.h} width={WIN_W + 2} height={1.6} fill={theme.sill} className="pointer-events-none" />
              <rect id={`win-${w.aptId}`} x={w.u} y={-(w.h + WIN_H)} width={WIN_W} height={WIN_H} rx={1.2}
                role="button" tabIndex={tabbable === w.aptId ? 0 : -1}
                aria-label={beds.length ? describeApartment(beds) : "Квартира"}
                aria-describedby={isHot ? "facade-card" : undefined}
                fill={fillOf(n)}
                stroke={isFocused || isHot ? theme.labelHot : "none"}
                strokeWidth={isFocused ? 2 : 1.25}
                className="cursor-pointer outline-none transition-[fill] duration-(--duration-fast)"
                onPointerEnter={(e) => { setHotAptId(w.aptId); card.tileProps.onPointerEnter(e); }}
                onPointerLeave={card.tileProps.onPointerLeave}
                onFocus={(e) => { setHotAptId(w.aptId); setFocusAptId(e.currentTarget.matches(":focus-visible") ? w.aptId : null); setTabAptId(w.aptId); card.tileProps.onFocus(e); }}
                onBlur={() => { setFocusAptId(null); card.close(); }}
                onKeyDown={(e) => onKey(e, bx.windows, w)}
                onClick={() => open(w.aptId)} />
            </g>
          );
        })}
      </g>
    );
  };

  const byId = new Map(data.buildings.map((b) => [b.id, b]));
  const pitch = (BUILDING_GAP + DEPTH * PROJ.sx) * scale;

  return (
    <div className="relative mt-3 flex flex-col overflow-hidden rounded-lg border border-line shadow-card lg:min-h-[440px] lg:flex-1"
      style={{ background: theme.sky }}>
      <SkyDecor time={time} />
      <div className="relative z-10 flex items-center gap-2 px-3 pt-3">
        {pages.length > 1 ? (
          <BuildingStrip time={time} current={current} onPick={goTo} isFiltered={isFiltered}
            pages={pages.map((pg) => pg.map((b) => ({ id: b.id, name: byId.get(b.id)?.name ?? "", count: freeByBuilding.get(b.id) ?? 0 })))} />
        ) : <span className="flex-1" />}
        <TimeToggle time={time} onChange={setTime} />
      </div>

      {/* lg+: the card takes the board's remaining height and the model scales to
          fit it. Below lg it scales to the width (never under MIN_SCALE; it scrolls). */}
      <div ref={frame} className="relative overflow-x-auto lg:flex-1" style={isLg ? undefined : { height: boxH }}>
        <div key={current} className={cn("absolute motion-safe:animate-pop", boxW > size.w ? "left-0" : "left-1/2 -translate-x-1/2", isLg ? "top-1/2 -translate-y-1/2" : "top-0")}
          style={{ width: boxW, height: boxH }}>
          <svg viewBox={`${v.x} ${v.y} ${v.width} ${v.height}`} className="block size-full select-none" role="group" aria-label="Здания объекта: окно — квартира">
            <SceneDefs />
            <SceneGround layout={layout} theme={theme} />
            {layout.trees.filter((t) => t.layer === -1).map((t, i) => <SceneTree key={`t-${i}`} tree={t} theme={theme} />)}
            {layout.buildings.map((bx, i) => {
              const colors = theme.buildings[data.buildings.findIndex((b) => b.id === bx.id) % theme.buildings.length];
              return (
                <Fragment key={bx.id}>
                  <BuildingShell b={bx} colors={colors} theme={theme} />
                  {windowLayer(bx)}
                  <BuildingEntrances b={bx} colors={colors} theme={theme} />
                  {layout.trees.filter((t) => t.layer === i).map((t, k) => <SceneTree key={`t-${i}-${k}`} tree={t} theme={theme} />)}
                  {i === last && layout.lamps.map((l) => <SceneLamp key={l.u} u={l.u} w={l.w} theme={theme} />)}
                </Fragment>
              );
            })}
          </svg>

          {layout.buildings.map((bx) => (
            <BuildingPin key={bx.id} bx={bx} view={v} theme={time} maxWidth={bx.length * scale + pitch - 12}
              name={byId.get(bx.id)?.name ?? ""} address={byId.get(bx.id)?.address ?? ""}
              count={freeByBuilding.get(bx.id) ?? 0} total={totalByBuilding.get(bx.id) ?? 0}
              isFiltered={isFiltered} onOpen={() => onOpenBuilding(bx.id)} />
          ))}
        </div>
      </div>

      {pages.length > 1 && (
        <>
          <PageArrow dir="prev" time={time} isDisabled={current === 0} onClick={() => goTo(current - 1)} />
          <PageArrow dir="next" time={time} isDisabled={current === pages.length - 1} onClick={() => goTo(current + 1)} />
        </>
      )}

      {card.anchor && hotBeds && (
        <ApartmentHovercard id="facade-card" beds={hotBeds} today={today} anchor={card.anchor} hotBedId={null}
          canSeeDebt={can.seeDebt(role)} handlers={card.cardProps} />
      )}
    </div>
  );
}

type PinProps = {
  bx: BuildingBox; view: { x: number; y: number; width: number; height: number }; theme: SceneTime; maxWidth: number;
  name: string; address: string; count: number; total: number; isFiltered: boolean; onOpen: () => void;
};

/** Label over the roof (HTML, so text stays crisp and it is a real button). */
function BuildingPin({ bx, view, theme, maxWidth, name, address, count, total, isFiltered, onOpen }: PinProps) {
  const p = project(bx.u + bx.length / 2, DEPTH / 2, bx.height + 16);
  const verb = isFiltered ? "подходит" : "свободно";
  const isDay = theme === "day";
  return (
    <button type="button" onClick={onOpen}
      aria-label={`${name}, ${address}: ${verb} ${count} из ${total}. Открыть план корпуса`}
      style={{ left: `${((p.x - view.x) / view.width) * 100}%`, top: `${((p.y - view.y) / view.height) * 100}%`, maxWidth }}
      className={cn(
        "group absolute flex -translate-x-1/2 -translate-y-full items-center gap-2.5 rounded-lg py-1.5 pr-3 pl-2.5 text-left shadow-float transition-transform duration-(--duration-fast)",
        "after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-x-[6px] after:border-t-[6px] after:border-x-transparent",
        "hover:-translate-y-[calc(100%+3px)] focus-visible:-translate-y-[calc(100%+3px)]",
        isDay ? "bg-ink text-paper after:border-t-ink" : "bg-white text-ink after:border-t-white",
      )}>
      <span className="tnum text-[19px] leading-none font-semibold">{count}</span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[12.5px] font-semibold">{name}</span>
        <span className={cn("block truncate text-[11px]", isDay ? "text-paper/70" : "text-muted")}>
          {verb} из {total} · {address}
        </span>
      </span>
    </button>
  );
}

const STARS = [
  [8, 12], [15, 30], [23, 8], [31, 22], [38, 6], [46, 18], [54, 10], [61, 28], [68, 7], [74, 20], [82, 12], [90, 26], [95, 8],
  [12, 44], [27, 38], [42, 34], [57, 40], [71, 36], [86, 42],
];

/** Clouds by day, stars and a moon in the evening. Decoration only. */
function SkyDecor({ time }: { time: SceneTime }) {
  if (time === "day") {
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-[9%] left-[12%] h-10 w-56 rounded-full bg-white/70 blur-2xl motion-safe:animate-drift" />
        <div className="absolute top-[18%] right-[16%] h-12 w-72 rounded-full bg-white/60 blur-2xl motion-safe:animate-drift [animation-delay:-20s]" />
        <div className="absolute top-[4%] right-[42%] h-8 w-40 rounded-full bg-white/50 blur-xl motion-safe:animate-drift [animation-delay:-35s]" />
      </div>
    );
  }
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {STARS.map(([x, y], i) => (
        <span key={i} className="absolute size-[2px] rounded-full bg-white motion-safe:animate-twinkle"
          style={{ left: `${x}%`, top: `${y}%`, opacity: 0.35 + (i % 4) * 0.15, animationDelay: `${-(i * 0.7)}s` }} />
      ))}
      <div className="absolute top-[9%] left-[9%] size-9 rounded-full bg-[#f4ecd2] shadow-[0_0_40px_10px_rgba(244,236,210,0.25)]" />
    </div>
  );
}

/** Legend for the model: what a lit window means under the current filter. */
export function FacadeLegend({ status, isFiltered }: { status: StatusFilter; isFiltered: boolean }) {
  const [time] = useSceneTime();
  const ramp = rampFor(status, time);
  const theme: SceneTheme = SCENES[time];
  const what = isFiltered ? "подходящих мест" : "свободных мест";
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted" aria-label="Легенда здания">
      <li>Окно — квартира, цвет — сколько {what}:</li>
      <li className="flex items-center gap-1.5"><span className="h-2.5 w-3.5 rounded-[2px] ring-1 ring-line" style={{ background: theme.glass }} />нет</li>
      {["1", "2", "3+"].map((label, i) => (
        <li key={label} className="flex items-center gap-1.5"><span className="h-2.5 w-3.5 rounded-[2px]" style={{ background: ramp[i] }} />{label}</li>
      ))}
    </ul>
  );
}
