import { Field, Input } from "@/components/ui/Field";
import { priceFor } from "./form-model";

/** Price per bed by room capacity, for every capacity the buildings use. */
export function PricesSection({ capacities, prices, onChange }: {
  capacities: number[]; prices: Record<number, string>; onChange: (capacity: number, value: string) => void;
}) {
  if (capacities.length === 0) return null;
  return (
    <section aria-labelledby="np-prices" className="rounded-lg border border-line bg-surface p-4 shadow-card">
      <h2 id="np-prices" className="text-[15px] font-semibold">Цены</h2>
      <p className="mb-3 text-xs text-muted">За одно место в месяц, по вместимости комнаты. Потом цену можно поменять при заселении.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {capacities.map((c) => (
          <Field key={c} label={`${c}-местная, ₸`}>
            <Input inputMode="numeric" className="tnum" value={prices[c] ?? String(priceFor(c))} onChange={(e) => onChange(c, e.target.value)} />
          </Field>
        ))}
      </div>
    </section>
  );
}
