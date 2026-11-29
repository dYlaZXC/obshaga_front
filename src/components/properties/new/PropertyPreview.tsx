"use client";

import { Fragment } from "react";
import { BuildingEntrances, BuildingShell, FRONT, SceneDefs, SceneGround, SceneLamp, SceneTree } from "@/components/board/FacadeScene";
import { SCENES } from "@/components/board/facade-theme";
import { planBuilding, type NewBuildingInput } from "@/lib/domain/property-actions";
import { layoutFacade, project, WIN_H, WIN_W, type FacadeApartment } from "@/lib/facade-layout";
import { money } from "@/lib/format";
import { isDrawable } from "./form-model";

const theme = SCENES.day;

/** The apartments a building of this shape will have, for drawing only. */
function apartmentsOf(b: NewBuildingInput, bi: number): FacadeApartment[] {
  const out: FacadeApartment[] = [];
  let n = 1;
  for (let e = 1; e <= b.entrances; e += 1)
    for (let f = b.firstFloor; f <= b.floors; f += 1)
      for (let k = 0; k < b.aptsPerFloor; k += 1, n += 1) out.push({ id: `p${bi}-${n}`, floor: f, entrance: e, number: n });
  return out;
}

type Props = { buildings: NewBuildingInput[]; prices: Record<number, number> };

/**
 * Live picture of the property being described: the same site model as the
 * board's "Здание" view, redrawn on every keystroke, plus what it will hold.
 */
export function PropertyPreview({ buildings, prices }: Props) {
  const drawable = buildings.filter(isDrawable);
  // cheap to redo on every keystroke: a few hundred windows at most
  const layout = layoutFacade(drawable.map((b, i) => ({ id: `p${i}`, floors: b.floors, entrances: b.entrances, apartments: apartmentsOf(b, i) })));
  const v = layout.view;
  const plans = drawable.map(planBuilding);
  const total = plans.reduce((t, p) => ({ apartments: t.apartments + p.apartments, rooms: t.rooms + p.rooms, beds: t.beds + p.beds }), { apartments: 0, rooms: 0, beds: 0 });
  const revenue = drawable.reduce((s, b, i) => s + plans[i].apartments * b.rooms.reduce((r, c) => r + c * (prices[c] || 0), 0), 0);

  return (
    <section aria-label="Как будет выглядеть объект" className="overflow-hidden rounded-lg border border-line shadow-card">
      <div className="relative aspect-[16/10]" style={{ background: theme.sky }}>
        {drawable.length === 0 ? (
          <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-muted">Заполните этажи, подъезды и квартиры — здесь появится макет</p>
        ) : (
          <svg viewBox={`${v.x} ${v.y} ${v.width} ${v.height}`} className="absolute inset-0 size-full" aria-hidden>
            <SceneDefs />
            <SceneGround layout={layout} theme={theme} />
            {layout.trees.filter((t) => t.layer === -1).map((t, i) => <SceneTree key={`t${i}`} tree={t} theme={theme} />)}
            {layout.buildings.map((bx, i) => {
              const colors = theme.buildings[i % theme.buildings.length];
              const name = drawable[i].name.trim() || `Корпус ${i + 1}`;
              const label = project(bx.u + bx.length / 2, 32, bx.height + 22);
              return (
                <Fragment key={bx.id}>
                  <BuildingShell b={bx} colors={colors} theme={theme} />
                  <g transform={FRONT}>
                    {bx.windows.map((w) => (
                      <rect key={w.aptId} x={w.u} y={-(w.h + WIN_H)} width={WIN_W} height={WIN_H} rx={1.2} fill={theme.glass} />
                    ))}
                  </g>
                  <BuildingEntrances b={bx} colors={colors} theme={theme} />
                  {layout.trees.filter((t) => t.layer === i).map((t, k) => <SceneTree key={`t${i}-${k}`} tree={t} theme={theme} />)}
                  {i === layout.buildings.length - 1 && layout.lamps.map((l) => <SceneLamp key={l.u} u={l.u} w={l.w} theme={theme} />)}
                  <text x={label.x} y={label.y} textAnchor="middle" className="fill-ink text-[13px] font-semibold">{name}</text>
                </Fragment>
              );
            })}
          </svg>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
        <Fact label="Корпусов" value={String(drawable.length)} />
        <Fact label="Квартир" value={String(total.apartments)} />
        <Fact label="Комнат" value={String(total.rooms)} />
        <Fact label="Мест" value={String(total.beds)} />
      </dl>
      <p className="border-t border-line bg-surface px-4 py-3 text-[13px] text-muted">
        При полной загрузке — <b className="tnum text-ink">{money(revenue)}</b> в месяц
        {total.beds > 0 && <> · в среднем {money(Math.round(revenue / total.beds))} за место</>}
      </p>
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface px-4 py-3">
      <dt className="text-[11.5px] text-muted">{label}</dt>
      <dd className="tnum text-xl font-semibold">{value}</dd>
    </div>
  );
}
