/**
 * Domain types. They mirror the future Django REST serializers one-to-one,
 * so swapping the mock store for the real API only changes the data layer.
 * Dates are ISO strings `YYYY-MM-DD`; money is integer tenge.
 */

export type ISODate = string;
export type Gender = "m" | "f";
export type Role = "owner" | "admin";
/** `internal` = balance carried between stays when a resident is moved. */
export type PaymentMethod = "cash" | "kaspi" | "transfer" | "internal";
export type PaymentKind = "payment" | "refund";
/**
 * Occupancy layer only (the pip fill). Money and housekeeping are separate
 * layers (flags on the bed), so a bed can be "leaving" and "in debt" at once.
 */
export type BedStatus = "free" | "booked" | "busy" | "leaving" | "blocked";
export type BookingSource = "whatsapp" | "phone" | "website" | "walk_in" | "organization" | "instagram";
export type BlockReason = "repair" | "closed" | "other";

/**
 * A dorm the owner runs as one business: its own staff, prices, WhatsApp and
 * payment details. Django adds an Organization above it (the SaaS customer).
 */
export interface Property {
  id: string;
  name: string;
  city: string;
}

/** A building of a property. The address lives here: buildings of one dorm may differ. */
export interface Building {
  id: string;
  propertyId: string;
  name: string;
  short: string;
  floors: number;
  entrances: number;
  aptsPerFloor: number;
  address: string;
}

export interface Apartment {
  id: string;
  buildingId: string;
  entrance: number;
  floor: number;
  number: number;
  gender: Gender;
}

export interface Room {
  id: string;
  apartmentId: string;
  index: number;
  capacity: number;
  price: number;
}

export interface Bed {
  id: string;
  roomId: string;
  index: number;
}

export interface Resident {
  id: string;
  fullName: string;
  phone: string;
  iin: string | null;
  gender: Gender;
  createdAt: ISODate;
}

/**
 * Periods everywhere are half-open [start, end): the end date is the first day
 * the bed is free again (check-out day), like hotel nights. `null` = open-ended.
 */
export interface Stay {
  id: string;
  residentId: string;
  bedId: string;
  checkIn: ISODate;
  /** Planned or actual check-out. `null` = open-ended. */
  checkOut: ISODate | null;
  monthlyPrice: number;
  endedAt: ISODate | null;
  source: BookingSource;
  /** Who entered it into the system (staff name or "Импорт из amoCRM"). */
  createdBy: string;
}

export interface Booking {
  id: string;
  bedId: string;
  fullName: string;
  phone: string;
  gender: Gender;
  from: ISODate;
  until: ISODate | null;
  monthlyPrice: number;
  source: BookingSource;
  createdBy: string;
  createdAt: ISODate;
}

/** Out of order: the bed cannot be let for the period (repair, closed…). */
export interface Block {
  id: string;
  bedId: string;
  from: ISODate;
  until: ISODate | null;
  reason: BlockReason;
  note: string | null;
  createdBy: string;
  createdAt: ISODate;
}

/** Housekeeping: a bed with a mark needs cleaning; no mark = clean. */
export interface CleaningMark {
  bedId: string;
  /** Local datetime the bed became dirty. */
  since: string;
  by: string;
}

export interface Payment {
  id: string;
  stayId: string;
  residentId: string;
  amount: number;
  method: PaymentMethod;
  kind: PaymentKind;
  date: ISODate;
  note: string | null;
  /** Cancelled by staff (entered by mistake): kept for the record, left out of every sum. */
  voidedAt?: ISODate | null;
  voidedBy?: string | null;
  voidReason?: string | null;
}

export interface ChatMessage {
  id: string;
  from: "them" | "us";
  text: string;
  /** Local datetime `YYYY-MM-DDTHH:mm:ss` (no zone): its date matches `today`. */
  at: string;
}

export interface Chat {
  residentId: string;
  unread: number;
  messages: ChatMessage[];
}

/** What a thing in a room is like; anything but "ok" means the flat needs attention. */
export type ItemCondition = "ok" | "damaged" | "repair" | "missing";

/**
 * A thing in a flat: in a room (wardrobe, bed, desk) or shared by the flat
 * (`roomId` null: fridge, stove). Counted, with its condition.
 */
export interface InventoryItem {
  id: string;
  apartmentId: string;
  roomId: string | null;
  name: string;
  quantity: number;
  condition: ItemCondition;
  note: string | null;
  /** Accounting number, when the owner keeps one. */
  code: string | null;
  updatedAt: ISODate;
  updatedBy: string;
}

export interface DormData {
  version: number;
  seededAt: ISODate;
  properties: Property[];
  buildings: Building[];
  apartments: Apartment[];
  rooms: Room[];
  beds: Bed[];
  residents: Resident[];
  stays: Stay[];
  bookings: Booking[];
  payments: Payment[];
  chats: Chat[];
  blocks: Block[];
  cleaning: CleaningMark[];
  inventory: InventoryItem[];
}
