"use client";

import { CheckCircle2, MapPin, Pencil } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useDormData } from "@/components/app/DormProvider";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { conflictsFor, describeConflict, type Period } from "@/lib/domain/availability";
import { addDaysISO, addMonthsISO, isValidISO } from "@/lib/domain/dates";
import { normalizePhone } from "@/lib/domain/phone";
import type { BedView } from "@/lib/domain/selectors";
import { dateDay, dateLong, money } from "@/lib/format";
import { SOURCE_LABEL, SOURCES } from "@/lib/status";
import { useDorm } from "@/lib/store/dorm-store";
import type { BookingSource, PaymentMethod } from "@/lib/types";
import { BedPicker } from "./BedPicker";
import { METHOD_OPTIONS } from "./StayDialogs";
import { useRun } from "./use-run";

type Mode = "checkin" | "book";
type Term = "open" | "1" | "3" | "6" | "custom";
type PayNow = "month" | "three" | "later";

type Props = { bedId: string | null; mode: Mode; from?: string; onClose: () => void };

/** End of the period from the chosen term; the end date is the check-out day (exclusive). */
function periodEnd(start: string, term: Term, custom: string): string | null {
  if (term === "open") return null;
  if (term === "custom") return custom;
  return addMonthsISO(start, Number(term));
}

export function CheckInDialog({ bedId, mode: initialMode, from, onClose }: Props) {
  const { data, idx, today } = useDormData();
  const run = useRun();
  const initialBed = bedId ? (idx.bedById.get(bedId) ?? null) : null;
  // Checking in the guest whose booking starts today (or is overdue): use that booking.
  const arrival = initialMode === "checkin" && initialBed && !initialBed.stay && initialBed.booking && initialBed.booking.from <= today ? initialBed.booking : null;

  const [mode, setMode] = useState<Mode>(initialMode);
  const [bed, setBed] = useState<BedView | null>(initialBed);
  const [isPicking, setPicking] = useState(!initialBed);
  const [fullName, setFullName] = useState(arrival?.fullName ?? "");
  const [phone, setPhone] = useState(arrival?.phone ?? "");
  const [iin, setIin] = useState("");
  const [source, setSource] = useState<BookingSource>(arrival?.source ?? (initialMode === "book" ? "whatsapp" : "walk_in"));
  const [start, setStart] = useState(from ?? (initialMode === "book" ? addDaysISO(today, 1) : today));
  const [term, setTerm] = useState<Term>(arrival ? (arrival.until ? "custom" : "open") : "open");
  const [custom, setCustom] = useState(arrival?.until ?? addMonthsISO(from ?? today, 1));
  const [price, setPrice] = useState(String(arrival?.monthlyPrice ?? initialBed?.room.price ?? ""));
  const [payNow, setPayNow] = useState<PayNow>("month");
  const [method, setMethod] = useState<Exclude<PaymentMethod, "internal">>("kaspi");
  const [touched, setTouched] = useState(false);

  const end = periodEnd(start, term, custom);
  const isPeriodValid = isValidISO(start) && (end === null || (isValidISO(end) && end > start));
  const period: Period | null = isPeriodValid ? { start, end } : null;
  // Live re-check of the whole period — the same rule the save enforces.
  const [conflict] = bed && period ? conflictsFor(data, bed.bed.id, period, today, { bookingId: arrival?.id }) : [];

  const monthly = Number(price.replace(/\D/g, "")) || 0;
  const payAmount = mode === "book" ? 0 : payNow === "month" ? monthly : payNow === "three" ? monthly * 3 : 0;
  const errors = {
    name: fullName.trim().length < 2 ? "Укажите имя и фамилию" : null,
    phone: !normalizePhone(phone) ? "Номер вида +7 7XX XXX XX XX" : null,
    iin: iin && !/^\d{12}$/.test(iin) ? "ИИН — 12 цифр" : null,
    price: monthly <= 0 ? "Укажите цену" : null,
    date: !isPeriodValid ? "Проверьте даты"
      : mode === "book" && start < today ? "Бронь не может начаться в прошлом"
      : mode === "checkin" && start > today ? "Заселение в будущем — переключитесь на «Забронировать»" : null,
  };
  const shown = (k: keyof typeof errors) => (touched ? errors[k] : null);

  const chooseBed = (b: BedView) => {
    setBed(b);
    setPicking(false);
    setPrice(String(b.room.price));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!bed || conflict || Object.values(errors).some(Boolean)) return;
    const gender = bed.apartment.gender;
    const store = useDorm.getState();
    if (mode === "book") {
      run(() => store.bookBed({ bedId: bed.bed.id, fullName, phone, gender, from: start, until: end, monthlyPrice: monthly, source }), `Забронировали с ${dateLong(start)}`);
      return;
    }
    run(
      () => store.checkIn({
        bedId: bed.bed.id, fullName, phone, gender, iin: iin || null, checkIn: start, checkOut: end, monthlyPrice: monthly,
        payment: payAmount ? { amount: payAmount, method } : null, source, bookingId: arrival?.id ?? null,
      }),
      payAmount ? `Заселили, оплата ${money(payAmount)}` : "Жилец заселён",
    );
  };

  const submitLabel = mode === "book" ? `Забронировать с ${dateDay(start)}` : payAmount ? `Заселить и принять ${money(payAmount)}` : "Заселить";

  return (
    <Sheet isOpen onClose={onClose} width="560px"
      title={mode === "book" ? "Новая бронь" : arrival ? "Заселение по брони" : "Заселить жильца"}
      footer={<Button type="submit" form="checkin-form" variant="primary" size="lg" isBlock disabled={!bed || Boolean(conflict)}>{submitLabel}</Button>}>
      <form id="checkin-form" onSubmit={submit} noValidate className="grid gap-5">
        {!arrival && (
          <Segmented look="track" label="Действие" value={mode} onChange={(m) => { setMode(m); setStart(m === "book" ? addDaysISO(today, 1) : today); }}
            options={[{ value: "checkin", label: "Заселить сейчас" }, { value: "book", label: "Забронировать" }]} />
        )}

        <fieldset className="grid gap-3">
          <legend className="eyebrow mb-2">Срок</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={mode === "book" ? "Заезд" : "Дата заселения"} error={shown("date")}>
              <Input type="date" min={mode === "book" ? today : undefined} max={mode === "checkin" ? today : undefined} value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field label="Выезд" hint={term === "open" ? "Без срока" : end ? `Свободно снова с ${dateDay(end)}` : undefined}>
              <Input type="date" min={start} value={term === "custom" ? custom : (end ?? "")} disabled={term !== "custom"} onChange={(e) => setCustom(e.target.value)} />
            </Field>
          </div>
          <Segmented look="track" label="Срок" value={term} onChange={setTerm}
            options={[{ value: "open", label: "Без срока" }, { value: "1", label: "1 мес" }, { value: "3", label: "3" }, { value: "6", label: "6" }, { value: "custom", label: "Дата" }]} />
        </fieldset>

        <fieldset className="grid gap-2">
          <legend className="eyebrow mb-2">Место</legend>
          {bed && !isPicking ? (
            <div className="flex items-center gap-3 rounded-md border border-line bg-white px-4 py-3">
              <MapPin size={18} className="text-muted" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">{bed.building.name}, кв. {bed.apartment.number}, комната {bed.room.index}, место {bed.bed.index}</div>
                <div className="text-xs text-muted">{bed.apartment.floor} этаж · {bed.room.capacity}-местная · {bed.apartment.gender === "f" ? "женская" : "мужская"}</div>
              </div>
              {!arrival && <Button size="sm" variant="ghost" icon={<Pencil size={14} />} onClick={() => setPicking(true)}>Изменить</Button>}
            </div>
          ) : (
            <BedPicker value={bed?.bed.id ?? null} onChange={chooseBed} gender={null} period={period} />
          )}
          {bed && period && !isPicking && (conflict ? (
            <p role="alert" className="rounded-md bg-debt-tint px-3 py-2 text-[13px] text-debt">{describeConflict(conflict, data)}</p>
          ) : (
            <p className="flex items-center gap-1.5 text-[13px] text-free"><CheckCircle2 size={14} /> Свободно на весь срок</p>
          ))}
        </fieldset>

        <fieldset className="grid gap-3">
          <legend className="eyebrow mb-2">Жилец</legend>
          <Field label="Имя и фамилия" error={shown("name")}>
            <Input autoComplete="off" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Садыкова Айгерим" maxLength={80} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Телефон (WhatsApp)" error={shown("phone")}>
              <Input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 701 000 00 00" maxLength={20} />
            </Field>
            <Field label="Источник брони" hint="Откуда пришёл жилец">
              <Select value={source} onChange={(e) => setSource(e.target.value as BookingSource)}>
                {SOURCES.map((s) => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}
              </Select>
            </Field>
          </div>
          {mode === "checkin" && (
            <Field label="ИИН" hint="Можно добавить позже" error={shown("iin")}>
              <Input inputMode="numeric" value={iin} onChange={(e) => setIin(e.target.value.replace(/\D/g, "").slice(0, 12))} placeholder="12 цифр" />
            </Field>
          )}
        </fieldset>

        <fieldset className="grid gap-3">
          <legend className="eyebrow mb-2">{mode === "book" ? "Цена" : "Оплата"}</legend>
          <Field label="Цена в месяц, ₸" error={shown("price")}>
            <Input inputMode="numeric" className="tnum" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, "").slice(0, 7))} />
          </Field>
          {mode === "checkin" && (
            <>
              <Segmented look="track" label="Оплата сейчас" value={payNow} onChange={setPayNow}
                options={[{ value: "month", label: "Месяц" }, { value: "three", label: "3 месяца" }, { value: "later", label: "Позже" }]} />
              {payNow !== "later" && <Segmented look="track" label="Способ оплаты" value={method} onChange={setMethod} options={METHOD_OPTIONS} />}
            </>
          )}
        </fieldset>
      </form>
    </Sheet>
  );
}
