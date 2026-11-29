import { BarChart3, Building2, Home, LayoutGrid, List, MessageCircle, UserCog, Users, Wallet, type LucideIcon } from "lucide-react";
import type { Role } from "@/lib/types";

export interface NavItem {
  href: string;
  label: string;
  /** For the phone's bottom bar, where six labels share 360px. */
  shortLabel?: string;
  icon: LucideIcon;
  isOwnerOnly?: boolean;
  shortcut: string;
  /** Other paths that light this item up (the board lives under "Объекты"). */
  also?: string[];
  /** Sub-sections: indented under the item in the sidebar, tabs on mobile. */
  children?: SubItem[];
}

export interface SubItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Sections of "Объекты". The board shows the property picked on the "Объекты" page. */
export const PROPERTY_SECTIONS: SubItem[] = [
  { href: "/properties", label: "Список", icon: List },
  { href: "/properties/analytics", label: "Аналитика", icon: BarChart3 },
  { href: "/board", label: "Шахматка", icon: LayoutGrid },
];

const HOME: NavItem = { href: "/home", label: "Главная", icon: Home, shortcut: "1" };
const BOARD: NavItem = { href: "/board", label: "Шахматка", icon: LayoutGrid, shortcut: "2" };
const PROPERTIES: NavItem = { href: "/properties", label: "Объекты", icon: Building2, shortcut: "2", also: ["/board"], children: PROPERTY_SECTIONS };
const REST: NavItem[] = [
  { href: "/residents", label: "Жильцы", icon: Users, shortcut: "3" },
  { href: "/money", label: "Деньги", icon: Wallet, isOwnerOnly: true, shortcut: "4" },
  { href: "/chats", label: "Чаты", icon: MessageCircle, shortcut: "5" },
  { href: "/staff", label: "Сотрудники", shortLabel: "Команда", icon: UserCog, isOwnerOnly: true, shortcut: "6" },
];

/**
 * Main menu for a user. With several properties the board is reached from the
 * "Объекты" table (each row has a "Шахматка" button); with one property the
 * table would be a single row, so the menu links to the board directly.
 */
export function navFor(role: Role, propertyCount: number): NavItem[] {
  const items = [HOME, propertyCount > 1 ? PROPERTIES : BOARD, ...REST];
  return items.filter((n) => role === "owner" || !n.isOwnerOnly);
}

export const isActive = (pathname: string, href: string): boolean =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

/** Sub-sections are separate pages, so only an exact match counts. */
export const isSubActive = (pathname: string, item: SubItem): boolean => pathname === item.href;

export const isNavActive = (pathname: string, item: NavItem): boolean =>
  [item.href, ...(item.also ?? [])].some((href) => isActive(pathname, href));
