"use client";

import { cn } from "@/lib/cn";
import { FileSpreadsheet, Search, Users } from "lucide-react";
import { AddLink } from "@/components/properties/AddLink";
import { useDeferredValue, useMemo, useState } from "react";
import { PageHeader } from "@/components/app/AppShell";
import { useDormData } from "@/components/app/DormProvider";
import { Avatar, Card, Empty, StatusBadge } from "@/components/ui/Bits";
import { Select } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { daysBetween } from "@/lib/domain/dates";
import { phoneDigits } from "@/lib/domain/phone";
import type { ResidentRow } from "@/lib/domain/selectors";
import { countLabel, dateDay, dateShort, money, PEOPLE, relativeDay } from "@/lib/format";
import { useQueryState, useResidentLink } from "@/lib/hooks/use-query-state";

type Filter = "all" | "debt" | "advance" | "leaving" | "new" | "noiin";
type Sort = "name" | "debt" | "paid" | "recent";

const FILTERS: Filter[] = ["all", "debt", "advance", "leaving", "new", "noiin"];
const SORTS: Sort[] = ["name", "debt", "paid", "recent"];
const PAGE = 40;
const NEW_DAYS = 30;

const FILTER_LABEL: Record<Filter, string> = { all: "Все", debt: "Долг", advance: "С авансом", leaving: "Скоро выезд", new: "Новые за месяц", noiin: "Без ИИН" };

function predicate(f: Filter, today: string): (r: ResidentRow) => boolean {
  switch (f) {
    case "debt": return (r) => r.totalDebt > 0;
    case "advance": return (r) => r.account.advance > 0;
    case "leaving": return (r) => r.place.status === "leaving";
    case "new": return (r) => daysBetween(r.stay.checkIn, today) <= NEW_DAYS;
    case "noiin": return (r) => !r.resident.iin;
    default: return () => true;
  }
}

const SORTERS: Record<Sort, (a: ResidentRow, b: ResidentRow) => number> = {
  name: (a, b) => a.resident.fullName.localeCompare(b.resident.fullName, "ru"),
  debt: (a, b) => b.totalDebt - a.totalDebt || b.account.advance - a.account.advance,
  paid: (a, b) => a.account.paidUntil.localeCompare(b.account.paidUntil),
  recent: (a, b) => b.stay.checkIn.localeCompare(a.stay.checkIn),
};

export function ResidentsView() {
  const { idx, today, scope } = useDormData();
  const openResident = useResidentLink();
  const [filter, setFilter] = useQueryState<Filter>("f", "all", FILTERS);
  const [sort, setSort] = useQueryState<Sort>("sort", "name", SORTS);
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const query = useDeferredValue(q.trim().toLowerCase());

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f, idx.rows.filter(predicate(f, today)).length])) as Record<Filter, number>, [idx.rows, today]);

  const rows = useMemo(() => {
    const digits = query.replace(/\D/g, "");
    return idx.rows
      .filter(predicate(filter, today))
      .filter((r) => !query
        || r.resident.fullName.toLowerCase().includes(query)
        || (digits.length >= 3 && phoneDigits(r.resident.phone).includes(digits))
        || String(r.place.apartment.number) === query)
      .sort(SORTERS[sort]);
  }, [idx.rows, filter, today, query, sort]);

  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Жильцы" isScoped title={`${countLabel(idx.rows.length, PEOPLE)} ${livesVerb(idx.rows.length)} сейчас`}>
        {scope !== "all" && <AddLink href="/residents/import" label="Импорт жильцов из Excel" text="Импорт" icon={<FileSpreadsheet size={16} aria-hidden />} />}
      </PageHeader>

      <div className="grid gap-3">
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-0 flex-1 sm:max-w-sm">
            <span className="sr-only">Поиск жильца</span>
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} placeholder="Имя, телефон или квартира"
              className="h-10 w-full rounded-[10px] border border-line bg-surface pr-3 pl-9 text-sm outline-none placeholder:text-faint focus:border-ink" />
          </label>
          <div className="w-44 shrink-0">
          <Select aria-label="Сортировка" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-10 text-sm">
            <option value="name">По имени</option>
            <option value="debt">Сначала долги</option>
            <option value="paid">По дате оплаты</option>
            <option value="recent">Сначала новые</option>
          </Select>
          </div>
        </div>
        <Segmented<Filter> label="Фильтр" value={filter} onChange={(v) => { setFilter(v); setLimit(PAGE); }}
          options={FILTERS.map((f) => ({ value: f, label: FILTER_LABEL[f], count: counts[f] }))} />
      </div>

      <Card className="mt-5 overflow-hidden">
        {rows.length === 0 ? <Empty icon={<Users size={20} />} title="Никого не нашли">Попробуйте другой фильтр или запрос</Empty> : (
          <table className="w-full text-sm">
            <thead className="hidden border-b border-line bg-paper/50 text-left md:table-header-group">
              <tr className="[&>th]:px-4 [&>th]:py-2.5 [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted">
                <th>Жилец</th><th>Место</th><th>Оплачено до</th><th className="text-right">Баланс</th><th>Статус</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.slice(0, limit).map((r) => <ResidentTr key={r.stay.id} r={r} today={today} onOpen={() => openResident(r.resident.id)} />)}
            </tbody>
          </table>
        )}
        {rows.length > limit && (
          <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="w-full border-t border-line py-3.5 text-sm font-medium text-ink-2 hover:bg-paper/50">
            Показать ещё · осталось {rows.length - limit}
          </button>
        )}
      </Card>
    </div>
  );
}

function ResidentTr({ r, today, onOpen }: { r: ResidentRow; today: string; onOpen: () => void }) {
  const balance = r.totalDebt > 0 ? -r.totalDebt : r.account.advance;
  const isOverdue = r.account.paidUntil < today && r.totalDebt > 0;
  return (
    <tr onClick={onOpen} className="group grid cursor-pointer grid-cols-[1fr_auto] gap-x-3 gap-y-1 px-4 py-3 transition-colors hover:bg-paper/50 md:table-row md:p-0 [&>td]:md:px-4 [&>td]:md:py-3">
      <td className="min-w-0">
        <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(); }} className="flex min-w-0 items-center gap-3 text-left">
          <Avatar name={r.resident.fullName} size={36} />
          <span className="min-w-0">
            <span className="block truncate font-medium group-hover:underline">{r.resident.fullName}</span>
            <span className="tnum block text-xs text-muted">{r.resident.phone}</span>
          </span>
        </button>
      </td>
      <td className="col-start-1 pl-12 text-xs text-ink-2 md:pl-4 md:text-sm">
        {r.place.building.short} · кв. {r.place.apartment.number} · к{r.place.room.index} · м{r.place.bed.index}
      </td>
      <td className="hidden md:table-cell">
        <span className={cn("tnum", isOverdue && "text-debt")}>{dateShort(r.account.paidUntil)}</span>
        {relativeDay(r.account.paidUntil, today) !== dateDay(r.account.paidUntil) && (
          <span className="block text-xs text-muted">{relativeDay(r.account.paidUntil, today)}</span>
        )}
      </td>
      <td className={cn("tnum col-start-2 row-start-1 self-center text-right font-medium md:table-cell", balance < 0 ? "text-debt" : balance > 0 ? "text-free" : "text-muted")}>
        {balance === 0 ? "—" : `${balance > 0 ? "+" : "−"}${money(Math.abs(balance))}`}
      </td>
      <td className="col-start-2 row-start-2 text-right md:table-cell md:text-left">
        {r.place.status !== "busy" ? <StatusBadge status={r.place.status} /> : <span className="hidden text-xs text-muted md:inline">Живёт</span>}
      </td>
    </tr>
  );
}

/** «1 человек живёт», «21 человек живёт», «11 человек живут». */
function livesVerb(n: number): string {
  return n % 10 === 1 && n % 100 !== 11 ? "живёт" : "живут";
}
