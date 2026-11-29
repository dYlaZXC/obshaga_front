"use client";

import { LayoutGrid, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { Card } from "@/components/ui/Bits";
import { Button } from "@/components/ui/Button";
import { moneySummary } from "@/lib/domain/money";
import { scopeData } from "@/lib/domain/scope";
import { buildIndex, occupancyRate } from "@/lib/domain/selectors";
import { countLabel, money, moneyShort } from "@/lib/format";
import { can } from "@/lib/permissions";
import { useDorm } from "@/lib/store/dorm-store";

/**
 * One row per dorm the user may open. The row's buttons pick the property and
 * go to its board or residents — this is the way into the board when a user
 * has several properties.
 */
export function PropertiesTable() {
  const { full, today, allowed, scope } = useDormData();
  const role = useDorm((s) => s.role);
  const setScope = useDorm((s) => s.setScope);
  const router = useRouter();
  const showMoney = can.seeFinance(role);

  const rows = useMemo(
    () =>
      allowed.map((p) => {
        const data = scopeData(full, p.id);
        const idx = buildIndex(data, today);
        return {
          p,
          buildings: data.buildings,
          counts: idx.counts,
          arrivals: idx.beds.filter((b) => b.isArrivalToday).length,
          departures: idx.beds.filter((b) => b.isDepartureToday).length,
          money: moneySummary(data, today),
        };
      }),
    [allowed, full, today],
  );

  const open = (propertyId: string, href: string) => {
    setScope(propertyId);
    router.push(href);
  };

  return (
    <Card className="overflow-hidden">
      <header className="flex items-baseline justify-between border-b border-line px-5 py-4">
        <h2 className="text-[15px] font-semibold">Общежития</h2>
        <span className="text-xs text-muted">{countLabel(rows.length, ["объект", "объекта", "объектов"])}</span>
      </header>
      <table className="w-full text-sm">
        <thead className="hidden bg-paper/50 text-left md:table-header-group">
          <tr className="[&>th]:px-5 [&>th]:py-2.5 [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted">
            <th>Объект</th>
            <th className="text-right">Мест</th>
            <th className="text-right">Загрузка</th>
            <th className="text-right">Свободно</th>
            <th className="text-right">Сегодня</th>
            <th className="text-right">Не сдаётся</th>
            {showMoney && <><th className="text-right">Поступило</th><th className="text-right">Долги</th></>}
            <th><span className="sr-only">Действия</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(({ p, buildings, counts, arrivals, departures, money: m }) => (
            <tr key={p.id} aria-current={scope === p.id ? "true" : undefined}
              className="aria-[current]:bg-paper-2/50 aria-[current]:shadow-[inset_3px_0_0_var(--color-ink)] grid grid-cols-2 gap-x-3 gap-y-1.5 px-5 py-4 md:table-row md:p-0 [&>td]:md:px-5 [&>td]:md:py-3.5 [&>td]:md:align-middle">
              <th scope="row" className="col-span-2 text-left font-normal md:px-5 md:py-3.5">
                <span className="block font-semibold whitespace-nowrap">{p.name}{scope === p.id && <span className="sr-only"> (выбран)</span>}</span>
                <span className="block text-xs text-muted">
                  {whereText(buildings.map((b) => b.address))}
                </span>
              </th>
              <Num label="Мест">{counts.total}</Num>
              <Num label="Загрузка"><b>{Math.round(occupancyRate(counts) * 100)}%</b></Num>
              <Num label="Свободно" className="text-free">{counts.free}</Num>
              <Num label="Сегодня">
                <span title="Заезды и выезды сегодня">↓{arrivals} ↑{departures}</span>
              </Num>
              <Num label="Не сдаётся">{counts.blocked}</Num>
              {showMoney && (
                <>
                  <Num label="Поступило"><span title={money(m.received)}>{moneyShort(m.received)}</span></Num>
                  <Num label="Долги" className="text-debt">{moneyShort(m.debt)}</Num>
                </>
              )}
              <td className="col-span-2 mt-1.5 md:mt-0">
                <div className="flex gap-1.5 md:justify-end">
                  <Button size="sm" variant="primary" icon={<LayoutGrid size={14} />} onClick={() => open(p.id, "/board")}
                    aria-label={`Шахматка: ${p.name}`} className="flex-1 md:flex-none">
                    Шахматка
                  </Button>
                  <Button size="sm" variant="secondary" icon={<Users size={14} />} onClick={() => open(p.id, "/residents")}
                    aria-label={`Жильцы: ${p.name}`} className="flex-1 md:flex-none">
                    Жильцы
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

/** "ул. Сатпаева, 12 · ул. Сатпаева, 14" — or, for a campus, "7 корпусов · мкр. Алатау, 1 и др.". */
export function whereText(addresses: readonly string[]): string {
  if (addresses.length <= 2) return addresses.join(" · ");
  return `${countLabel(addresses.length, ["корпус", "корпуса", "корпусов"])} · ${addresses[0]} и др.`;
}

function Num({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <td className={`tnum md:text-right md:whitespace-nowrap ${className ?? ""}`}>
      <span className="text-muted md:hidden">{label} </span>
      {children}
    </td>
  );
}
