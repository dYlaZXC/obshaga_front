/**
 * Moving residents in from a spreadsheet (the previous system, Excel, amoCRM
 * export). Pure: the screen reads the file, these functions understand it,
 * check every row against the property and plan where each person goes.
 * Django (dorms/actions.py → import_residents) re-checks and saves.
 */
import type { Apartment, Bed, DormData, Gender, ISODate, Payment, Resident, Room, Stay } from "@/lib/types";
import { conflictsFor, describeConflict, overlaps } from "./availability";
import { countPeriodsDue } from "./billing";
import { addMonthsISO, isValidISO } from "./dates";
import { type ActionContext, assertGender, assertPeriod, assertPeriodFree, cleanGuest, DomainError, fail, IIN_RE, requireBed } from "./guards";
import { normalizePhone } from "./phone";
import { nameKey } from "./property-actions";

export const IMPORT_MAX_ROWS = 1000;
export const OPENING_NOTE = "Перенос из прошлой системы";

export type ImportField =
  | "fullName" | "phone" | "iin" | "gender" | "building" | "apartment" | "room" | "bed"
  | "checkIn" | "checkOut" | "price" | "paidUntil" | "debt";

export const FIELDS: { key: ImportField; label: string; isRequired?: boolean; hint?: string }[] = [
  { key: "fullName", label: "ФИО", isRequired: true },
  { key: "phone", label: "Телефон", isRequired: true },
  { key: "apartment", label: "Квартира", isRequired: true, hint: "номер квартиры" },
  { key: "checkIn", label: "Дата заселения", isRequired: true },
  { key: "building", label: "Корпус", hint: "если корпусов несколько" },
  { key: "room", label: "Комната", hint: "номер комнаты в квартире" },
  { key: "bed", label: "Место", hint: "номер места в комнате" },
  { key: "iin", label: "ИИН" },
  { key: "gender", label: "Пол", hint: "М / Ж; по умолчанию — как у квартиры" },
  { key: "checkOut", label: "Дата выезда" },
  { key: "price", label: "Цена в месяц", hint: "по умолчанию — цена комнаты" },
  { key: "paidUntil", label: "Оплачено до" },
  { key: "debt", label: "Долг, ₸" },
];

/** Header words that mean a field, lowercase, without punctuation. */
const SYNONYMS: Record<ImportField, string[]> = {
  fullName: ["фио", "фио жильца", "жилец", "имя", "имя фамилия", "фамилия имя", "фамилия имя отчество", "студент", "name", "full name"],
  phone: ["телефон", "тел", "номер телефона", "whatsapp", "ватсап", "мобильный", "phone"],
  iin: ["иин", "iin"],
  gender: ["пол", "gender", "м ж"],
  building: ["корпус", "здание", "блок", "building"],
  apartment: ["квартира", "кв", "номер квартиры", "apartment", "flat"],
  room: ["комната", "ком", "номер комнаты", "room"],
  bed: ["место", "койка", "кровать", "номер места", "bed"],
  checkIn: ["дата заселения", "заселение", "заселен", "заселён", "дата въезда", "въезд", "с", "check in", "checkin"],
  checkOut: ["дата выезда", "выезд", "до", "по", "check out", "checkout"],
  price: ["цена", "стоимость", "оплата в месяц", "цена в месяц", "сумма в месяц", "тариф", "price"],
  paidUntil: ["оплачено до", "оплачен до", "оплата до", "paid until"],
  debt: ["долг", "задолженность", "debt"],
};

export type Cell = string | number | boolean | Date | null | undefined;
export type Mapping = Partial<Record<ImportField, number>>;

/** "Ф.И.О." → "фио", "Дата_заселения" → "дата заселения". */
const clean = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/\./g, "").replace(/[^a-zа-я0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

/** Which column holds which field, by the header row. Each column is used once. */
export function detectColumns(header: readonly Cell[]): Mapping {
  const names = header.map((h) => clean(String(h ?? "")));
  const mapping: Mapping = {};
  const used = new Set<number>();
  // exact words first, then "contains", so «Дата выезда» is not taken by «Дата»
  for (const pass of ["exact", "contains"] as const) {
    for (const { key } of FIELDS) {
      if (mapping[key] !== undefined) continue;
      const words = SYNONYMS[key].map(clean);
      const i = names.findIndex((n, k) => !used.has(k) && n !== "" && (pass === "exact" ? words.includes(n) : words.some((w) => w.length > 2 && n.includes(w))));
      if (i >= 0) {
        mapping[key] = i;
        used.add(i);
      }
    }
  }
  return mapping;
}

/** A spreadsheet date: a real Date, an Excel serial number, `ДД.ММ.ГГГГ`, `ГГГГ-ММ-ДД` or `ДД/ММ/ГГГГ`. */
export function parseDate(v: Cell): ISODate | null {
  if (v === null || v === undefined || v === "") return null;
  // Spreadsheet dates are calendar days stored as UTC midnight: read the UTC parts, never the local clock.
  const fromUtc = (d: Date) => (Number.isNaN(d.getTime()) ? null : valid(String(d.getUTCFullYear()), String(d.getUTCMonth() + 1), String(d.getUTCDate())));
  if (v instanceof Date) return fromUtc(v);
  if (typeof v === "number") {
    // Excel serial day (1900 system): 45000 ≈ 2023
    if (v < 20_000 || v > 80_000) return null;
    return fromUtc(new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86_400_000));
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return valid(m[1], m[2], m[3]);
  m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{2}|\d{4})$/);
  if (m) return valid(m[3].length === 2 ? `20${m[3]}` : m[3], m[2], m[1]);
  return null;
}

function valid(y: string, mo: string, d: string): ISODate | null {
  const iso = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  return isValidISO(iso) ? iso : null;
}

/** "90 000 ₸" → 90000; null when there is no number. */
export function parseMoney(v: Cell): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v) : null;
  const digits = String(v ?? "").replace(/[^\d]/g, "");
  return digits ? Number(digits) : null;
}

export function parseGender(v: Cell): Gender | null {
  const s = clean(String(v ?? ""));
  if (/^(м|муж|мужской|мужчина|m|male)$/.test(s)) return "m";
  if (/^(ж|жен|женский|женщина|f|female)$/.test(s)) return "f";
  return null;
}

const text = (v: Cell) => (v instanceof Date ? (parseDate(v) ?? "") : String(v ?? "")).trim();
const int = (v: Cell) => {
  const s = text(v).replace(/[^\d]/g, "");
  return s ? Number(s) : null;
};

/** One row of the file, as typed, before it is placed. */
export interface SourceRow {
  /** Row number in the file (1-based, as Excel shows it). */
  line: number;
  get: (f: ImportField) => Cell;
}

/** Data rows (after the header), skipping empty ones. */
export function sourceRows(table: readonly (readonly Cell[])[], mapping: Mapping, headerIndex = 0): SourceRow[] {
  return table.slice(headerIndex + 1).flatMap((cells, i) => {
    if (cells.every((c) => text(c) === "")) return [];
    return [{ line: headerIndex + i + 2, get: (f: ImportField) => (mapping[f] === undefined ? undefined : cells[mapping[f]]) }];
  });
}

/** A row ready to be saved: a bed, a person, a period, the money already paid. */
export interface ImportRow {
  line: number;
  bedId: string;
  fullName: string;
  phone: string;
  iin: string | null;
  gender: Gender;
  checkIn: ISODate;
  checkOut: ISODate | null;
  monthlyPrice: number;
  /** Paid before the move, as one opening payment (0: nothing). */
  paid: number;
}

export interface ImportPlan {
  rows: ImportRow[];
  problems: { line: number; message: string }[];
  /** No "paid until" / "debt" column: everyone is taken as paid up to today. */
  isPaymentAssumed: boolean;
}

interface Place { bed: Bed; room: Room; apartment: Apartment }

/** Where a row goes: building → flat → (room → bed) or the first bed free for the period. */
function placeFor(data: DormData, r: SourceRow, period: { start: ISODate; end: ISODate | null }, taken: ImportRow[], today: ISODate): Place {
  const buildings = data.buildings;
  const wanted = text(r.get("building"));
  const building = wanted
    ? buildings.find((b) =>
        nameKey(b.name) === nameKey(wanted) || nameKey(b.short) === nameKey(wanted) ||
        // "1" or "К-1" for «Корпус 1»
        (/\d/.test(wanted) && b.name.replace(/\D/g, "") === wanted.replace(/\D/g, "")))
    : buildings.length === 1 ? buildings[0] : undefined;
  if (!building) fail(wanted ? `корпус «${wanted}» не найден` : "укажите корпус: в объекте их несколько");
  const number = int(r.get("apartment"));
  if (number === null) fail("укажите номер квартиры");
  const apartment = data.apartments.find((a) => a.buildingId === building.id && a.number === number) ?? fail(`в ${building.name} нет квартиры ${number}`);
  const rooms = data.rooms.filter((x) => x.apartmentId === apartment.id).sort((a, b) => a.index - b.index);
  const roomNo = int(r.get("room"));
  const roomList = roomNo === null ? rooms : rooms.filter((x) => x.index === roomNo);
  if (roomList.length === 0) fail(`в квартире ${number} нет комнаты ${roomNo}`);
  const bedNo = int(r.get("bed"));
  const isFree = (bed: Bed) =>
    conflictsFor(data, bed.id, period, today).length === 0 &&
    !taken.some((t) => t.bedId === bed.id && overlaps({ start: t.checkIn, end: t.checkOut }, period));
  const candidates = roomList.flatMap((room) =>
    data.beds.filter((b) => b.roomId === room.id && (bedNo === null || b.index === bedNo)).sort((a, b) => a.index - b.index).map((bed) => ({ bed, room })));
  if (candidates.length === 0) fail(`в квартире ${number} нет места ${bedNo}`);
  const free = candidates.find((c) => isFree(c.bed));
  if (!free) {
    const c = candidates[0];
    const [conflict] = conflictsFor(data, c.bed.id, period, today);
    fail(bedNo !== null && conflict ? describeConflict(conflict, data) : `в квартире ${number} нет свободного места на эти даты`);
  }
  return { ...free, apartment };
}

/** Whole months from `from` to `until` (as billing counts them). */
function monthsBetween(from: ISODate, until: ISODate): number {
  let n = 0;
  while (n < 600 && addMonthsISO(from, n + 1) <= until) n += 1;
  return n;
}

/** Checks every row against the property (one property's data) and plans it. */
export function planImport(data: DormData, source: readonly SourceRow[], mapping: Mapping, today: ISODate): ImportPlan {
  const rows: ImportRow[] = [];
  const problems: ImportPlan["problems"] = [];
  const seenPhones = new Map<string, number>();
  const isPaymentAssumed = mapping.paidUntil === undefined && mapping.debt === undefined;
  if (source.length > IMPORT_MAX_ROWS) problems.push({ line: 0, message: `Не больше ${IMPORT_MAX_ROWS} строк за раз — разделите файл` });

  for (const r of source.slice(0, IMPORT_MAX_ROWS)) {
    try {
      const fullName = text(r.get("fullName"));
      const rawPhone = text(r.get("phone"));
      if (!fullName) fail("нет ФИО");
      if (!rawPhone) fail("нет телефона");
      const phone = normalizePhone(rawPhone) ?? fail(`телефон «${rawPhone}» не похож на казахстанский мобильный`);
      const iin = text(r.get("iin")).replace(/\D/g, "") || null;
      if (iin && !IIN_RE.test(iin)) fail("ИИН — 12 цифр");
      const checkIn = parseDate(r.get("checkIn")) ?? fail(text(r.get("checkIn")) ? `не понимаю дату заселения «${text(r.get("checkIn"))}»` : "нет даты заселения");
      if (checkIn > today) fail("заселение в будущем — оформите бронь");
      const rawOut = r.get("checkOut");
      const checkOut = text(rawOut) ? parseDate(rawOut) ?? fail(`не понимаю дату выезда «${text(rawOut)}»`) : null;
      if (checkOut !== null && checkOut <= checkIn) fail("дата выезда раньше заселения");
      const period = { start: checkIn, end: checkOut };

      const place = placeFor(data, r, period, rows, today);
      const genderCell = text(r.get("gender"));
      const gender = genderCell ? parseGender(genderCell) ?? fail(`пол «${genderCell}»: ожидается М или Ж`) : place.apartment.gender;
      if (gender !== place.apartment.gender) fail(`квартира ${place.apartment.number} ${place.apartment.gender === "f" ? "женская" : "мужская"}`);
      const monthlyPrice = text(r.get("price")) ? parseMoney(r.get("price")) ?? fail("не понимаю цену") : place.room.price;

      const due = countPeriodsDue({ checkIn, checkOut, endedAt: null } as Stay, today) * monthlyPrice;
      let paid = due;
      if (text(r.get("paidUntil"))) {
        const until = parseDate(r.get("paidUntil")) ?? fail(`не понимаю дату «${text(r.get("paidUntil"))}» в «Оплачено до»`);
        paid = until <= checkIn ? 0 : monthsBetween(checkIn, until) * monthlyPrice;
      } else if (text(r.get("debt"))) {
        paid = Math.max(0, due - (parseMoney(r.get("debt")) ?? fail("не понимаю сумму долга")));
      }

      if (isLiving(data, phone)) fail("жилец с этим телефоном уже живёт в общежитии");
      const earlier = seenPhones.get(phone);
      if (earlier) fail(`этот телефон уже есть в строке ${earlier}`);
      seenPhones.set(phone, r.line);
      rows.push({ line: r.line, bedId: place.bed.id, fullName, phone, iin, gender, checkIn, checkOut, monthlyPrice, paid });
    } catch (e) {
      if (!(e instanceof DomainError)) throw e;
      problems.push({ line: r.line, message: e.message });
    }
  }
  return { rows, problems, isPaymentAssumed };
}

/** Someone with this phone lives here now: importing them again would make a second person. */
function isLiving(data: DormData, phone: string): boolean {
  const ids = new Set(data.residents.filter((r) => r.phone === phone).map((r) => r.id));
  return ids.size > 0 && data.stays.some((s) => ids.has(s.residentId) && !s.endedAt);
}

/** Saves planned rows: residents, stays and opening payments. All or nothing. */
export function importResidents(data: DormData, input: { rows: ImportRow[] }, ctx: ActionContext): DormData {
  if (input.rows.length === 0) fail("Нет строк для импорта");
  if (input.rows.length > IMPORT_MAX_ROWS) fail(`Не больше ${IMPORT_MAX_ROWS} строк за раз`);
  let next = data;
  for (const row of input.rows) {
    try {
      next = importOne(next, row, ctx);
    } catch (e) {
      if (e instanceof DomainError) fail(`Строка ${row.line}: ${e.message}`);
      throw e;
    }
  }
  return next;
}

function importOne(data: DormData, row: ImportRow, ctx: ActionContext): DormData {
  const guest = cleanGuest(row);
  const { apartment } = requireBed(data, row.bedId);
  assertGender(apartment, guest.gender);
  const period = assertPeriod(row.checkIn, row.checkOut);
  if (row.checkIn > ctx.today) fail("Заселение в будущем — оформите бронь");
  if (row.iin && !IIN_RE.test(row.iin)) fail("ИИН — 12 цифр");
  if (!Number.isInteger(row.monthlyPrice) || row.monthlyPrice < 0) fail("Неверная цена");
  if (!Number.isInteger(row.paid) || row.paid < 0) fail("Неверная сумма оплаты");
  assertPeriodFree(data, row.bedId, period, ctx.today);
  if (isLiving(data, guest.phone)) fail("жилец с этим телефоном уже живёт в общежитии");

  const resident: Resident = { id: ctx.id(), ...guest, iin: row.iin, createdAt: ctx.today };
  // a check-out already in the past: the stay is history, not an overdue one holding the bed
  const endedAt = row.checkOut !== null && row.checkOut <= ctx.today ? row.checkOut : null;
  const stay: Stay = {
    id: ctx.id(), residentId: resident.id, bedId: row.bedId, checkIn: row.checkIn, checkOut: row.checkOut,
    monthlyPrice: row.monthlyPrice, endedAt, source: "organization", createdBy: `Импорт · ${ctx.actor}`,
  };
  const payments: Payment[] = row.paid > 0
    ? [{ id: ctx.id(), stayId: stay.id, residentId: resident.id, amount: row.paid, method: "internal", kind: "payment", date: ctx.today, note: OPENING_NOTE }]
    : [];
  return { ...data, residents: [...data.residents, resident], stays: [...data.stays, stay], payments: [...data.payments, ...payments] };
}

/** A CSV the user can fill in Excel: the headers this importer understands, one example row. */
export function templateCsv(): string {
  const header = ["ФИО", "Телефон", "ИИН", "Пол", "Корпус", "Квартира", "Комната", "Место", "Дата заселения", "Дата выезда", "Цена", "Оплачено до"];
  const example = ["Ахметов Марат", "+7 701 234 56 78", "", "М", "Корпус 1", "12", "1", "2", "01.09.2026", "31.05.2027", "55000", "01.12.2026"];
  return `﻿${[header, example].map((r) => r.join(";")).join("\r\n")}\r\n`;
}

/** CSV as Excel writes it: `;` or `,`, quotes for cells with separators. */
export function parseCsv(textIn: string): string[][] {
  const s = textIn.replace(/^﻿/, "");
  const firstLine = s.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let isQuoted = false;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (isQuoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i += 1; }
      else if (c === '"') isQuoted = false;
      else cell += c;
    } else if (c === '"') isQuoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i += 1;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
