import type { ReactNode } from "react";
import { Card } from "@/components/ui/Bits";

export type LegendItem = { name: string; color: string; mark: "line" | "rect" };

type Props = {
  title: string;
  subtitle?: string;
  legend?: LegendItem[];
  /** The same numbers as a table: the chart's accessible twin. */
  table: ReactNode;
  children: ReactNode;
  className?: string;
};

export function ChartCard({ title, subtitle, legend, table, children, className }: Props) {
  return (
    <Card className={className}>
      <div className="px-5 pt-4 pb-5">
        <header className="mb-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <div>
            <h3 className="text-[15px] font-semibold">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {legend && legend.length > 1 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-label="Легенда">
              {legend.map((l) => (
                <li key={l.name} className="flex items-center gap-1.5">
                  <span aria-hidden className={l.mark === "line" ? "h-0.5 w-3.5 rounded-full" : "size-2.5 rounded-[3px]"} style={{ background: l.color }} />
                  {l.name}
                </li>
              ))}
            </ul>
          )}
        </header>
        {children}
        <details className="group mt-4 text-sm">
          <summary className="cursor-pointer text-xs font-medium text-muted select-none hover:text-ink">
            <span className="group-open:hidden">Показать таблицей</span>
            <span className="hidden group-open:inline">Скрыть таблицу</span>
          </summary>
          <div className="mt-3 overflow-x-auto">{table}</div>
        </details>
      </div>
    </Card>
  );
}

/** Plain table for the "Показать таблицей" twin. */
export function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="border-b border-line text-left text-muted">
          {head.map((h, i) => <th key={h} className={i ? "px-2 py-1.5 text-right font-medium" : "py-1.5 pr-2 font-medium"}>{h}</th>)}
        </tr>
      </thead>
      <tbody className="divide-y divide-line/70">
        {rows.map((r) => (
          <tr key={String(r[0])}>
            {r.map((c, i) => <td key={i} className={i ? "tnum px-2 py-1.5 text-right" : "py-1.5 pr-2"}>{c}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
