"use client";

import { Settings2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { PageHeader } from "@/components/app/AppShell";
import { useDormData } from "@/components/app/DormProvider";
import { ObjectsTabs } from "@/components/properties/ObjectsTabs";
import { AddLink } from "@/components/properties/AddLink";
import { PropertiesView } from "@/components/properties/PropertiesView";
import { useDorm } from "@/lib/store/dorm-store";
import type { BedView } from "@/lib/domain/selectors";
import { BoardLegend, BoardToolbar } from "./BoardToolbar";
import { BuildingFacade, FacadeLegend } from "./BuildingFacade";
import { FloorGrid, type Floor } from "./FloorGrid";
import { Timeline } from "./Timeline";
import { useBoardFilters } from "./use-board-filters";

/** Group a building's beds into floors (top first) → entrances → apartments. */
function toFloors(beds: BedView[]): Floor[] {
  const byFloor = new Map<number, Map<number, Map<string, BedView[]>>>();
  for (const b of beds) {
    const f = byFloor.get(b.apartment.floor) ?? new Map();
    const e = f.get(b.apartment.entrance) ?? new Map();
    e.set(b.apartment.id, [...(e.get(b.apartment.id) ?? []), b]);
    f.set(b.apartment.entrance, e);
    byFloor.set(b.apartment.floor, f);
  }
  return [...byFloor.entries()]
    .sort(([a], [b]) => b - a)
    .map(([floor, ents]) => ({
      floor,
      entrances: [...ents.entries()].sort(([a], [b]) => a - b).map(([entrance, apts]) => ({ entrance, apartments: [...apts.values()] })),
    }));
}

/**
 * Two views of one board (hotel PMS convention):
 * - План: "what is happening now and where" — floors × entrances.
 * - Календарь: "who arrives and leaves when, where is room for a period" — beds × dates.
 */
export function BoardView() {
  const { scope } = useDormData();
  // The board is always one property: with "Все объекты" chosen, show the
  // properties table — each row opens its own board.
  if (scope === "all") return <PropertiesView eyebrow="Шахматка" title="Выберите объект" />;
  return <PropertyBoard />;
}

/** "Объекты / Общежитие на Сатпаева" — the way back to the table, when there is one. */
function BoardCrumb({ name }: { name: string }) {
  const { allowed } = useDormData();
  if (allowed.length <= 1) return <>Шахматка · {name}</>;
  return (
    <nav aria-label="Путь">
      <Link href="/properties" className="underline-offset-4 hover:text-ink hover:underline">Объекты</Link>
      <span aria-hidden className="mx-1.5 text-faint">/</span>
      <span aria-current="page">{name}</span>
    </nav>
  );
}

function PropertyBoard() {
  const { idx, data, allowed } = useDormData();
  const role = useDorm((s) => s.role);
  const f = useBoardFilters();
  const floors = useMemo(() => toFloors(f.beds), [f.beds]);
  const isBuildingView = f.view === "building";
  // The building view covers the whole property; plan and calendar one building.
  const scopeBeds = isBuildingView ? idx.beds : f.beds;
  const counts = isBuildingView ? idx.counts : idx.countsByBuilding.get(f.building.id);
  const matching = scopeBeds.filter(f.isMatch).length;
  const propertyName = data.properties[0]?.name ?? f.building.name;
  const title = isBuildingView || data.buildings.length === 1 ? propertyName : f.building.name;
  const where = isBuildingView
    ? `${data.buildings.length} ${data.buildings.length === 1 ? "здание" : "корпуса"}`
    : `${f.building.floors - 1} этажей · ${f.building.entrances} подъезда · ${f.building.address}`;

  return (
    // lg+: the page is at least one viewport tall (minus the shell's padding) and the
    // board takes the rest, so floors stretch to fill it. A building with more floors
    // than fit simply makes the page taller — it scrolls like any other page.
    <div className="flex animate-rise flex-col lg:min-h-[calc(100dvh-76px)]">
      <PageHeader eyebrow={<BoardCrumb name={propertyName} />} title={title}>
        {role === "owner" && (
          <div className="flex shrink-0 gap-2">
            <AddLink href="/properties/edit" label={`Настройки объекта «${propertyName}»: названия, цены, корпуса`} text="Настроить" icon={<Settings2 size={16} aria-hidden />} />
            <AddLink href="/properties/buildings/new" label={`Добавить корпус в «${propertyName}»`} text="Корпус" />
            {/* with one property there is no "Объекты" in the menu: this is the way to a second dorm */}
            {allowed.length <= 1 && <AddLink href="/properties/new" label="Добавить объект" text="Объект" />}
          </div>
        )}
      </PageHeader>
      <ObjectsTabs />
      <BoardToolbar f={f} counts={counts} matching={matching} />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px]">
        <p className="text-muted">
          {f.isFiltered ? "Подходит" : "Всего мест"}: <span className="tnum font-semibold text-ink">{matching}</span> из {scopeBeds.length} · {where}
        </p>
        {isBuildingView ? <FacadeLegend status={f.status} isFiltered={f.isFiltered} /> : <BoardLegend />}
      </div>

      {f.view === "plan" && (
        <>
          <FloorGrid floors={floors} entrances={f.building.entrances} isMatch={f.isMatch} isFiltered={f.isFiltered} />
          <p className="mt-2 shrink-0 text-xs text-muted">Одна плашка — одно место, строка — комната. Нажмите на квартиру, чтобы открыть места и действия.</p>
        </>
      )}
      {f.view === "calendar" && (
        <Timeline key={f.period?.start ?? "now"} beds={f.beds} isMatch={f.isMatch} isFiltered={f.isFiltered} period={f.period} />
      )}
      {isBuildingView && (
        <>
          <BuildingFacade isMatch={f.isMatch} isFiltered={f.isFiltered} status={f.status} onOpenBuilding={f.openBuilding} />
          <p className="mt-2 shrink-0 text-xs text-muted">
            <span className="hidden lg:inline">Наведите на окно — квартира и её места. Нажмите на метку корпуса, чтобы открыть его план. С клавиатуры: Tab к окнам, стрелки — между ними, Enter — открыть.</span>
            <span className="lg:hidden">Нажмите на окно, чтобы открыть квартиру, или на метку корпуса — его план.{data.buildings.length > 1 ? " Другие корпуса — прокрутите вбок." : ""}</span>
          </p>
        </>
      )}
    </div>
  );
}
