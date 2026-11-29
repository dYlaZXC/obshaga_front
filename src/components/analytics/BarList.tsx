type Row = { key: string; name: string; value: number; detail: string };

/**
 * Horizontal bars on one baseline, one hue, figures printed beside each bar —
 * so nothing depends on hover. Keep `rows` ranked, or in their natural order
 * for ordered categories (e.g. debt age).
 */
export function BarList({ rows, color, label }: { rows: Row[]; color: string; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul aria-label={label} className="grid gap-3">
      {rows.map((r) => (
        // narrow: name + figure on one line, the bar under them; wide: one row
        <li key={r.key} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 text-sm sm:grid-cols-[minmax(8rem,15rem)_1fr_auto]">
          <span className="truncate text-ink-2">{r.name}</span>
          <span className="col-span-2 row-start-2 h-2.5 rounded-r-[4px] bg-paper-2/70 sm:col-span-1 sm:col-start-2 sm:row-start-1">
            <span className="block h-full rounded-r-[4px]" style={{ width: `${(r.value / max) * 100}%`, background: color }} />
          </span>
          <span className="tnum text-right text-xs whitespace-nowrap text-ink-2 sm:col-start-3 sm:row-start-1">{r.detail}</span>
        </li>
      ))}
    </ul>
  );
}
