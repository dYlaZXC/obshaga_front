"use client";

import { cn } from "@/lib/cn";
import Link from "next/link";
import { useDormData } from "@/components/app/DormProvider";
import { Card } from "@/components/ui/Bits";
import { BedPip } from "@/components/ui/BedPip";
import { freeBeds, occupancyRate } from "@/lib/domain/selectors";
import { BEDS, countLabel } from "@/lib/format";
import { STATUS } from "@/lib/status";
import type { BedStatus } from "@/lib/types";

const ORDER: BedStatus[] = ["busy", "leaving", "booked", "free", "blocked"];

export function OccupancyPanel() {
  const { data, idx } = useDormData();
  const c = idx.counts;
  const pct = Math.round(occupancyRate(c) * 100);
  const occupied = c.busy + c.leaving + c.debt;
  const free = freeBeds(idx);
  const byCap = [2, 3, 4, 5].map((cap) => ({ cap, n: free.filter((b) => b.room.capacity === cap).length }));

  return (
    <Card className="p-5 md:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="eyebrow">Занято сейчас</h2>
          <p className="mt-2 flex items-baseline gap-3">
            <span className="text-[56px] leading-none font-semibold tracking-tight md:text-[64px]">{pct}%</span>
            <span className="text-sm text-muted"><span className="tnum font-medium text-ink">{occupied}</span> из {countLabel(c.total, BEDS)}</span>
          </p>
        </div>
        <Link href="/board" className="text-sm font-medium whitespace-nowrap text-ink-2 underline-offset-4 hover:underline">Шахматка →</Link>
      </div>

      {/* thin segmented bar: one whole split into parts, legend carries names + counts */}
      <div role="img" aria-label={ORDER.map((s) => `${STATUS[s].label}: ${c[s]}`).join(", ")} className="mt-6 flex h-2 gap-[2px]">
        {ORDER.filter((s) => c[s] > 0).map((s) => (
          <span key={s} className={cn("rounded-full", STATUS[s].fill)} style={{ flexGrow: c[s] }} />
        ))}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        {ORDER.map((s) => (
          <li key={s}>
            <Link href={`/board?s=${s}`} className="group inline-flex items-center gap-2 text-[13px]">
              <BedPip status={s} />
              <span className="text-ink-2 group-hover:underline">{STATUS[s].label}</span>
              <span className="tnum font-semibold">{c[s]}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-3 border-t border-line pt-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <span className="text-[13px] text-muted">Свободно по типам</span>
        <div className="flex flex-wrap gap-2">
          {byCap.map(({ cap, n }) => (
            <Link key={cap} href={`/board?s=free&c=${cap}`}
              className={cn("inline-flex h-8 items-center gap-2 rounded-full border px-3 text-[13px] transition-colors", n ? "border-line bg-white hover:border-free" : "border-dashed border-line text-faint")}>
              {cap}-местные <span className={cn("tnum font-semibold", n && "text-free")}>{n}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        {data.buildings.map((b) => {
          const bc = idx.countsByBuilding.get(b.id);
          if (!bc) return null;
          return (
            <Link key={b.id} href={`/board?b=${b.id}`} className="rounded-md bg-paper/70 px-4 py-3 transition-colors hover:bg-paper-2">
              <div className="text-[13px] font-medium">{b.name}</div>
              <div className="mt-1 text-xs text-muted">
                <span className="tnum font-medium text-free">{bc.free}</span> свободно · <span className="tnum font-medium text-debt">{bc.debt}</span> долг
              </div>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}
