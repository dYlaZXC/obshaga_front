"use client";

import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ChangeEvent } from "react";
import { PageHeader } from "@/components/app/AppShell";
import { useDormData } from "@/components/app/DormProvider";
import { Empty } from "@/components/ui/Bits";
import { Button } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import {
  type Cell, detectColumns, FIELDS, type ImportField, type Mapping, parseCsv, planImport, sourceRows, templateCsv,
} from "@/lib/domain/import";
import { countLabel, dateShort, money, PEOPLE } from "@/lib/format";
import { useDorm } from "@/lib/store/dorm-store";
import { toast } from "@/lib/store/toast-store";

const PREVIEW_ROWS = 8;
const SHOWN_PROBLEMS = 50;
/** The header is the first of these rows that names at least two known columns. */
const HEADER_SEARCH_ROWS = 10;

interface Loaded {
  name: string;
  table: Cell[][];
  headerIndex: number;
}

async function readTable(file: File): Promise<Cell[][]> {
  if (/\.csv$/i.test(file.name)) return parseCsv(await file.text());
  const { readSheet } = await import("read-excel-file/browser");
  return (await readSheet(file)) as Cell[][];
}

function findHeader(table: Cell[][]): number {
  const i = table.slice(0, HEADER_SEARCH_ROWS).findIndex((row) => Object.keys(detectColumns(row)).length >= 2);
  return Math.max(0, i);
}

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([templateCsv()], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "obshaga-zhiltsy.csv" });
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * «Импорт жильцов»: a spreadsheet from the previous system → residents on
 * their beds, with what they already paid. Every row is checked first; only
 * the good ones are saved, all at once.
 */
export function ImportView() {
  const { data, scope } = useDormData();
  const property = scope === "all" ? undefined : data.properties[0];

  if (!property) {
    return (
      <div className="animate-rise">
        <PageHeader eyebrow="Жильцы" title="Импорт из Excel" />
        <Empty icon={<FileSpreadsheet size={20} />} title="Сначала выберите общежитие">
          <Link href="/properties" className="underline underline-offset-4">Откройте «Объекты»</Link> и выберите, куда переносить жильцов.
        </Empty>
      </div>
    );
  }
  return <Importer propertyName={property.name} />;
}

function Importer({ propertyName }: { propertyName: string }) {
  const { data, today, idx } = useDormData();
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [isReading, setReading] = useState(false);
  const [isSaving, setSaving] = useState(false);

  const plan = useMemo(() => {
    if (!loaded) return null;
    return planImport(data, sourceRows(loaded.table, mapping, loaded.headerIndex), mapping, today);
  }, [data, loaded, mapping, today]);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setReading(true);
    try {
      const table = await readTable(file);
      const headerIndex = findHeader(table);
      setLoaded({ name: file.name, table, headerIndex });
      setMapping(detectColumns(table[headerIndex] ?? []));
    } catch {
      toast("Не удалось прочитать файл. Сохраните его в Excel как .xlsx или .csv и попробуйте ещё раз", "error");
    } finally {
      setReading(false);
    }
  };

  const save = async () => {
    if (!plan || plan.rows.length === 0 || isSaving) return;
    setSaving(true);
    const r = await useDorm.getState().importResidents(plan.rows);
    setSaving(false);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(`Перенесли ${countLabel(plan.rows.length, PEOPLE)}`, "ok");
    router.push("/residents");
  };

  const header = loaded?.table[loaded.headerIndex] ?? [];
  const missing = FIELDS.filter((f) => f.isRequired && mapping[f.key] === undefined);

  return (
    <div className="animate-rise">
      <PageHeader eyebrow={propertyName} title="Импорт жильцов" />
      <div className="grid max-w-4xl grid-cols-[minmax(0,1fr)] gap-5">
        <section className="min-w-0 rounded-lg border border-line bg-surface p-4 shadow-card md:p-5">
          <h2 className="text-[15px] font-semibold">1. Файл</h2>
          <p className="mt-1 text-sm text-muted">
            Таблица из Excel (.xlsx) или CSV: одна строка — один жилец. Нужны ФИО, телефон, номер квартиры и дата заселения;
            корпус, комната, место, ИИН, цена, «оплачено до» или долг — если есть.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-ink px-4 text-sm font-medium text-paper hover:bg-ink-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2">
              <Upload size={16} aria-hidden />{isReading ? "Читаем…" : loaded ? "Другой файл" : "Выбрать файл"}
              <input type="file" accept=".xlsx,.csv" className="sr-only" onChange={(e) => void onFile(e)} aria-label="Файл с жильцами" />
            </label>
            <Button variant="ghost" icon={<Download size={16} />} onClick={downloadTemplate}>Скачать шаблон</Button>
            {loaded && <span className="text-sm text-muted">{loaded.name} · {countLabel(Math.max(0, loaded.table.length - loaded.headerIndex - 1), ["строка", "строки", "строк"])}</span>}
          </div>
        </section>

        {loaded && (
          <section className="min-w-0 rounded-lg border border-line bg-surface p-4 shadow-card md:p-5">
            <h2 className="text-[15px] font-semibold">2. Колонки</h2>
            <p className="mt-1 mb-3 text-sm text-muted">Узнали по заголовкам. Если что-то не так — выберите колонку вручную.</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FIELDS.map((f) => (
                <Field key={f.key} label={`${f.label}${f.isRequired ? " *" : ""}`} hint={f.hint}>
                  <Select value={mapping[f.key] ?? ""} onChange={(e) => setMapping((m) => withColumn(m, f.key, e.target.value))}>
                    <option value="">— нет —</option>
                    {header.map((h, i) => <option key={i} value={i}>{String(h ?? "").trim() || `Колонка ${i + 1}`}</option>)}
                  </Select>
                </Field>
              ))}
            </div>
            {missing.length > 0 && (
              <p role="alert" className="mt-3 rounded-md bg-debt-tint px-3 py-2 text-sm text-debt">Выберите колонки: {missing.map((f) => f.label).join(", ")}</p>
            )}
          </section>
        )}

        {plan && missing.length === 0 && (
          <section className="min-w-0 rounded-lg border border-line bg-surface p-4 shadow-card md:p-5">
            <h2 className="text-[15px] font-semibold">3. Проверка</h2>
            <div className="mt-3 flex flex-wrap gap-3 text-sm">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-free-tint px-3 py-1.5 font-medium text-free">
                <CheckCircle2 size={15} aria-hidden />Готово к переносу: {plan.rows.length}
              </span>
              {plan.problems.length > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-debt-tint px-3 py-1.5 font-medium text-debt">
                  <AlertTriangle size={15} aria-hidden />С ошибками: {plan.problems.length}
                </span>
              )}
            </div>
            {plan.isPaymentAssumed && (
              <p className="mt-3 rounded-md bg-leaving-tint px-3 py-2 text-sm text-leaving-ink">
                В файле нет «Оплачено до» и долга: считаем, что все оплатили по сегодняшний день. Если это не так, выберите колонку выше.
              </p>
            )}

            {plan.problems.length > 0 && (
              <details className="mt-3" open={plan.rows.length === 0}>
                <summary className="cursor-pointer text-sm font-medium">Строки с ошибками — они не перенесутся</summary>
                <ul className="mt-2 grid max-h-72 gap-1 overflow-auto text-sm">
                  {plan.problems.slice(0, SHOWN_PROBLEMS).map((p) => (
                    <li key={`${p.line}-${p.message}`}><span className="tnum text-muted">{p.line ? `Строка ${p.line}` : "Файл"}:</span> {p.message}</li>
                  ))}
                  {plan.problems.length > SHOWN_PROBLEMS && <li className="text-muted">…и ещё {plan.problems.length - SHOWN_PROBLEMS}</li>}
                </ul>
              </details>
            )}

            {plan.rows.length > 0 && (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="py-2 pr-3 font-medium">Жилец</th><th className="py-2 pr-3 font-medium">Место</th>
                      <th className="py-2 pr-3 font-medium">С</th><th className="py-2 pr-3 font-medium">Цена</th><th className="py-2 font-medium">Уже оплатил</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.rows.slice(0, PREVIEW_ROWS).map((r) => {
                      const b = idx.bedById.get(r.bedId);
                      return (
                        <tr key={r.line} className="border-t border-line">
                          <td className="py-2 pr-3"><span className="block font-medium">{r.fullName}</span><span className="text-xs text-muted">{r.phone}</span></td>
                          <td className="py-2 pr-3 whitespace-nowrap">{b ? `${b.building.short} · кв. ${b.apartment.number} · к${b.room.index} · м${b.bed.index}` : "—"}</td>
                          <td className="tnum py-2 pr-3 whitespace-nowrap">{dateShort(r.checkIn)}</td>
                          <td className="tnum py-2 pr-3 whitespace-nowrap">{money(r.monthlyPrice)}</td>
                          <td className="tnum py-2 whitespace-nowrap">{money(r.paid)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {plan.rows.length > PREVIEW_ROWS && <p className="mt-2 text-xs text-muted">…и ещё {plan.rows.length - PREVIEW_ROWS}</p>}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button variant="primary" size="lg" disabled={plan.rows.length === 0 || isSaving} onClick={() => void save()}>
                {isSaving ? "Переносим…" : `Перенести ${countLabel(plan.rows.length, PEOPLE)}`}
              </Button>
              <span className="text-xs text-muted">Оплаты до переноса запишутся одной строкой «Перенос из прошлой системы» и не попадут в поступления месяца.</span>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

/** Points a field at a column; a column feeds one field only. */
function withColumn(m: Mapping, field: ImportField, value: string): Mapping {
  const next: Mapping = Object.fromEntries(Object.entries(m).filter(([k, v]) => k !== field && String(v) !== value));
  if (value !== "") next[field] = Number(value);
  return next;
}
