/**
 * The status dictionary — one source of truth for the board, the bed card,
 * the legend and docs/shahmatka.md. Each entry says what it means, where it
 * comes from and how it looks, so no status depends on colour alone (WCAG 1.4.1).
 */
import type { BedStatus, BlockReason, BookingSource } from "@/lib/types";

interface StatusMeta {
  label: string;
  /** Solid fill for dots. Pips use BedPip, which adds a shape per status. */
  fill: string;
  /** Tinted background + coloured text for badges. */
  badge: string;
  text: string;
  /** Non-colour cue, as said in the legend. */
  shape: string;
  means: string;
  source: string;
}

/** Occupancy layer: exactly one per bed, it is the pip fill. */
export const STATUS: Record<BedStatus, StatusMeta> = {
  free: {
    label: "Свободно", fill: "bg-free", badge: "bg-free-tint text-free", text: "text-free", shape: "контур",
    means: "Можно заселять или бронировать", source: "Нет проживания, брони в ближайшие 7 дней и блокировки",
  },
  booked: {
    label: "Бронь", fill: "bg-booked", badge: "bg-booked-tint text-booked", text: "text-booked", shape: "заливка",
    means: "Место ждёт гостя", source: "Бронь, которая уже идёт или начнётся в ближайшие 7 дней",
  },
  busy: {
    label: "Занято", fill: "bg-busy", badge: "bg-busy-tint text-busy", text: "text-busy", shape: "заливка",
    means: "Живёт жилец", source: "Активное проживание",
  },
  leaving: {
    label: "Скоро выезд", fill: "bg-leaving", badge: "bg-leaving-tint text-leaving-ink", text: "text-leaving-ink", shape: "наполовину",
    means: "Жилец выезжает в ближайшие 7 дней", source: "Дата выезда в проживании",
  },
  blocked: {
    label: "Не сдаётся", fill: "bg-blocked", badge: "bg-paper-2 text-ink-2", text: "text-ink-2", shape: "штриховка",
    means: "Ремонт или закрыто — сдавать нельзя", source: "Блокировка места: причина, срок и кто поставил",
  },
};

export type Flag = "debt" | "dirty" | "repair";

/** Independent layers: shown as markers on top of any occupancy. */
export const FLAGS: Record<Flag, Omit<StatusMeta, "fill"> & { marker: string }> = {
  debt: {
    label: "Долг", badge: "bg-debt-tint text-debt", text: "text-debt", shape: "красная полоса снизу", marker: "bg-debt",
    means: "Жилец не доплатил за начавшиеся месяцы", source: "Начисления по проживанию минус оплаты",
  },
  dirty: {
    label: "Нужна уборка", badge: "bg-dirty-tint text-dirty", text: "text-dirty", shape: "уголок сверху", marker: "bg-dirty",
    means: "Место не готово к заезду", source: "Отметка об уборке: ставится при выезде или вручную",
  },
  repair: {
    label: "Нужен ремонт", badge: "bg-repair-tint text-repair", text: "text-repair", shape: "гаечный ключ на квартире", marker: "bg-repair",
    means: "В комнате или в квартире что-то сломано, повреждено или пропало", source: "Инвентарь квартиры: состояние вещей",
  },
};

export const BLOCK_REASON: Record<BlockReason, string> = { repair: "Ремонт", closed: "Закрыто", other: "Другое" };

/** Cloudbeds-style booking source; for a dorm "направление" = a company or university sends people. */
export const SOURCE_LABEL: Record<BookingSource, string> = {
  whatsapp: "WhatsApp",
  phone: "Звонок",
  walk_in: "Пришёл сам",
  website: "Сайт",
  instagram: "Instagram",
  organization: "Направление от организации",
};

export const SOURCES = Object.keys(SOURCE_LABEL) as BookingSource[];

export const CAPACITY_LABEL: Record<number, string> = {
  2: "двухместная",
  3: "трёхместная",
  4: "четырёхместная",
  5: "пятиместная",
};
