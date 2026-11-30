"use client";

import { Crown, LogOut, PanelLeftClose, PanelLeftOpen, RotateCcw, UserCog } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Bits";
import { Segmented } from "@/components/ui/Segmented";
import { cn } from "@/lib/cn";
import { debtors, occupancyRate, type StatusCounts } from "@/lib/domain/selectors";
import { isDemoActive, useDorm } from "@/lib/store/dorm-store";
import { useSession } from "@/lib/store/session-store";
import { useSidebar } from "@/lib/store/sidebar-store";
import { toast } from "@/lib/store/toast-store";
import type { Role } from "@/lib/types";
import { useDormData } from "./DormProvider";
import { Logo } from "./Logo";
import { isNavActive, isSubActive, navFor, type NavItem } from "./nav";

/** Key that folds and unfolds the sidebar. */
const TOGGLE_KEY = "[";

export function useNavBadges(): Record<string, number> {
  const { data, idx } = useDormData();
  return {
    "/chats": data.chats.reduce((s, c) => s + c.unread, 0),
    "/residents": debtors(idx).length,
  };
}

function useToggleKey(toggle: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== TOGGLE_KEY || e.metaKey || e.ctrlKey || e.altKey) return;
      const isTyping = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]");
      if (isTyping || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);
}

/**
 * Desktop menu. Folds to a rail of icons (state kept in localStorage); in the
 * rail every control keeps its name for screen readers and shows it on hover
 * and keyboard focus.
 */
export function Sidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  const badges = useNavBadges();
  const { allowed } = useDormData();
  const isCollapsed = useSidebar((s) => s.isCollapsed);
  const isDemo = useDorm(isDemoActive);
  const toggle = useSidebar((s) => s.toggle);
  useToggleKey(toggle);
  const items = navFor(role, allowed.length);
  const toggleLabel = isCollapsed ? "Развернуть меню" : "Свернуть меню";

  return (
    <aside
      data-collapsed={isCollapsed || undefined}
      className={cn(
        "sticky top-0 z-30 hidden h-dvh shrink-0 flex-col border-r border-line bg-paper/60 py-5 backdrop-blur lg:flex",
        "motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out",
        isCollapsed ? "w-[68px] px-2.5" : "w-[244px] px-3",
      )}
    >
      <div className={cn("flex items-center", isCollapsed ? "flex-col gap-3" : "justify-between pl-3")}>
        <Link href="/home" aria-label="Общага — на главную" className="rounded-md py-1.5 focus-visible:outline-2 focus-visible:outline-offset-2">
          <Logo isCompact={isCollapsed} />
        </Link>
        <span className="group relative">
          <IconButton label={toggleLabel} onClick={toggle} aria-expanded={!isCollapsed} aria-keyshortcuts={TOGGLE_KEY} className="size-9 text-muted" title={undefined}>
            {isCollapsed ? <PanelLeftOpen size={17} aria-hidden /> : <PanelLeftClose size={17} aria-hidden />}
          </IconButton>
          <Tip side={isCollapsed ? "right" : "below"}>{toggleLabel} <kbd className="ml-1 opacity-60">{TOGGLE_KEY}</kbd></Tip>
        </span>
      </div>

      <nav aria-label="Основное меню" className={cn("grid gap-0.5", isCollapsed ? "mt-5" : "mt-7")}>
        {items.map((n) => (
          <SidebarItem key={n.href} item={n} pathname={pathname} badge={badges[n.href]} isCollapsed={isCollapsed} />
        ))}
      </nav>

      {!isCollapsed && <Occupancy />}

      <div className={cn("mt-auto grid grid-cols-[minmax(0,1fr)] gap-3", isCollapsed ? "justify-items-center" : "px-1")}>
        {isDemo && <RoleSwitch role={role} isCollapsed={isCollapsed} />}
        <SessionFooter isCollapsed={isCollapsed} />
      </div>
    </aside>
  );
}

/** Name of a rail control, shown on hover and focus. Hidden from screen readers: the control has its own label. */
function Tip({ children, side = "right" }: { children: ReactNode; side?: "right" | "below" }) {
  return (
    <span aria-hidden
      className={cn(
        "pointer-events-none absolute z-50 rounded-md bg-ink px-2 py-1 text-[12px] font-medium whitespace-nowrap text-paper opacity-0 shadow-float",
        "transition-opacity duration-(--duration-fast) group-hover:opacity-100 group-has-[:focus-visible]:opacity-100",
        side === "right" ? "top-1/2 left-full ml-2.5 -translate-y-1/2" : "top-full right-0 mt-1.5",
      )}>
      {children}
    </span>
  );
}

function SidebarItem({ item: n, pathname, badge, isCollapsed }: { item: NavItem; pathname: string; badge: number | undefined; isCollapsed: boolean }) {
  const inSection = isNavActive(pathname, n);
  // A section with sub-items is only tinted; the dark pill marks the exact page.
  const hasSubs = Boolean(n.children?.length);
  const isPill = inSection && !hasSubs;
  const tone = isPill ? "bg-ink text-paper" : inSection ? "bg-paper-2 text-ink" : "text-ink-2 hover:bg-paper-2";

  if (isCollapsed) {
    return (
      <>
        <span className="group relative">
          <Link href={n.href} aria-current={isPill ? "page" : undefined} aria-label={badge ? `${n.label}, ${badge}` : n.label}
            className={cn("relative grid size-12 place-items-center rounded-[10px] transition-colors", tone)}>
            <n.icon size={19} strokeWidth={inSection ? 2.2 : 1.8} aria-hidden />
            {badge ? <RailBadge count={badge} isDebt={n.href === "/residents"} /> : null}
          </Link>
          <Tip>{n.label}{badge ? ` · ${badge}` : ""}</Tip>
        </span>
        {hasSubs && (
          <ul className="mx-auto mt-0.5 mb-1 grid gap-0.5 border-l border-line pl-1">
            {n.children?.map((c) => {
              const isActive = isSubActive(pathname, c);
              return (
                <li key={c.href} className="group relative">
                  <Link href={c.href} aria-current={isActive ? "page" : undefined} aria-label={c.label}
                    className={cn("grid size-8 place-items-center rounded-[8px] transition-colors", isActive ? "bg-ink text-paper" : "text-muted hover:bg-paper-2 hover:text-ink")}>
                    <c.icon size={15} strokeWidth={isActive ? 2.2 : 1.8} aria-hidden />
                  </Link>
                  <Tip>{c.label}</Tip>
                </li>
              );
            })}
          </ul>
        )}
      </>
    );
  }

  return (
    <>
      <Link href={n.href} aria-current={isPill ? "page" : undefined}
        className={cn("group flex h-10 items-center gap-3 rounded-[10px] px-3 text-[14px] font-medium transition-colors", tone)}>
        <n.icon size={18} strokeWidth={inSection ? 2.2 : 1.8} />
        <span className="flex-1">{n.label}</span>
        {badge ? (
          <span className={cn("tnum rounded-full px-1.5 text-[11px] font-semibold", isPill ? "bg-paper/20" : n.href === "/residents" ? "bg-debt-tint text-debt" : "bg-ink text-paper")}>
            {badge}
          </span>
        ) : (
          <span className={cn("text-[11px] opacity-0 transition-opacity group-hover:opacity-100", isPill ? "text-paper/50" : "text-faint")}>{n.shortcut}</span>
        )}
      </Link>
      {hasSubs && (
        <ul className="mt-0.5 mb-1 ml-[21px] grid gap-0.5 border-l border-line pl-2">
          {n.children?.map((c) => {
            const isActive = isSubActive(pathname, c);
            return (
              <li key={c.href}>
                <Link href={c.href} aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex h-8 items-center gap-2.5 rounded-[8px] px-2.5 text-[13px] font-medium transition-colors",
                    isActive ? "bg-ink text-paper" : "text-muted hover:bg-paper-2 hover:text-ink",
                  )}>
                  <c.icon size={15} strokeWidth={isActive ? 2.2 : 1.8} aria-hidden />
                  {c.label}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function RailBadge({ count, isDebt }: { count: number; isDebt: boolean }) {
  return (
    <span aria-hidden
      className={cn(
        "tnum absolute top-0.5 right-0.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[9.5px] font-semibold ring-2 ring-paper",
        isDebt ? "bg-debt text-white" : "bg-ink text-paper",
      )}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

/** Occupancy of the current property's buildings, or of every property. */
function Occupancy() {
  const { data, idx, scope, full } = useDormData();
  const setScope = useDorm((s) => s.setScope);
  const title = scope === "all" ? "Все объекты" : data.properties[0]?.name ?? "Здание";
  return (
    <div className="mt-8 px-3">
      <div className="eyebrow mb-3 truncate" title={title}>{title}</div>
      {scope === "all"
        ? full.properties.map((p) => {
            const ids = full.buildings.filter((b) => b.propertyId === p.id).map((b) => b.id);
            return <OccupancyLink key={p.id} label={p.name} counts={sumCounts(ids.map((id) => idx.countsByBuilding.get(id)))} onClick={() => setScope(p.id)} />;
          })
        : data.buildings.map((b) => (
            <OccupancyLink key={b.id} label={b.name} hint={data.buildings.length > 1 ? undefined : b.address} counts={idx.countsByBuilding.get(b.id)} href={`/board?b=${b.id}`} />
          ))}
    </div>
  );
}

const ROLE_NAME: Record<Role, string> = { owner: "Владелец", admin: "Админ" };

/** Demo helper: look at the app as the owner or as an admin. */
function RoleSwitch({ role, isCollapsed }: { role: Role; isCollapsed: boolean }) {
  const setRole = useDorm((s) => s.setRole);
  if (isCollapsed) {
    const next: Role = role === "owner" ? "admin" : "owner";
    const label = `Смотреть как: ${ROLE_NAME[role]}. Переключить на «${ROLE_NAME[next]}»`;
    return (
      <span className="group relative">
        <IconButton label={label} title={undefined} onClick={() => setRole(next)} className="size-9 bg-paper-2/80 text-ink">
          {role === "owner" ? <Crown size={16} aria-hidden /> : <UserCog size={16} aria-hidden />}
        </IconButton>
        <Tip>Смотреть как: {ROLE_NAME[role]}</Tip>
      </span>
    );
  }
  return (
    <div>
      <div className="eyebrow mb-2 px-2">Смотреть как</div>
      <Segmented<Role> look="track" label="Роль" value={role} onChange={setRole}
        options={[{ value: "owner", label: ROLE_NAME.owner }, { value: "admin", label: ROLE_NAME.admin }]} />
    </div>
  );
}

/** Who is in: a signed-in staff member (with "Выйти") or a demo visitor. */
function SessionFooter({ isCollapsed }: { isCollapsed: boolean }) {
  const user = useSession((s) => s.user);
  const signOut = useSession((s) => s.signOut);
  const isDemo = useDorm(isDemoActive);
  const reset = useDorm((s) => s.reset);
  const lock = useDorm((s) => s.lock);
  const dropLive = useDorm((s) => s.dropLive);
  const isSignedIn = Boolean(user) && !isDemo;
  const resetDemo = () => {
    reset();
    toast("Демо-данные сброшены", "info");
  };
  const leave = isSignedIn ? () => void signOut().then(dropLive) : lock;
  const leaveLabel = isSignedIn ? "Выйти" : "Выйти из демо";

  if (isCollapsed) {
    return (
      <div className="grid justify-items-center gap-1">
        {isSignedIn && user && (
          <span className="group relative">
            <span tabIndex={0} aria-label={`${user.name}, ${user.email}`} className="block rounded-full focus-visible:outline-2 focus-visible:outline-offset-2">
              <Avatar name={user.name} size={30} />
            </span>
            <Tip>{user.email}</Tip>
          </span>
        )}
        {isDemo && <RailButton label="Сбросить демо-данные" onClick={resetDemo}><RotateCcw size={15} aria-hidden /></RailButton>}
        <RailButton label={leaveLabel} onClick={leave}><LogOut size={15} aria-hidden /></RailButton>
      </div>
    );
  }

  if (isSignedIn && user) {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
        <div className="flex min-w-0 items-center gap-2.5 rounded-md px-2 py-1.5">
          <Avatar name={user.name} size={30} className="shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium">{user.name}</span>
            <span className="block truncate text-[11.5px] text-muted">{user.email}</span>
          </span>
          <IconButton label={leaveLabel} onClick={leave} className="size-8 shrink-0"><LogOut size={15} /></IconButton>
        </div>
      </div>
    );
  }
  return (
    <div className="flex gap-1">
      <Button size="sm" variant="ghost" className="flex-1 justify-start" icon={<RotateCcw size={14} />} onClick={resetDemo}>Сбросить демо</Button>
      <IconButton label={leaveLabel} onClick={leave} className="size-8"><LogOut size={15} /></IconButton>
    </div>
  );
}

function RailButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <span className="group relative">
      <IconButton label={label} title={undefined} onClick={onClick} className="size-9 text-muted">{children}</IconButton>
      <Tip>{label}</Tip>
    </span>
  );
}

function sumCounts(list: (StatusCounts | undefined)[]): StatusCounts {
  const out: StatusCounts = { free: 0, booked: 0, busy: 0, leaving: 0, blocked: 0, total: 0, debt: 0, dirty: 0, repair: 0 };
  for (const c of list) if (c) for (const k of Object.keys(out) as (keyof StatusCounts)[]) out[k] += c[k];
  return out;
}

type OccupancyLinkProps = { label: string; hint?: string; counts: StatusCounts | undefined; href?: string; onClick?: () => void };

/** Occupancy at a glance: occupied share of sellable beds, bar = occupancy layer only. */
function OccupancyLink({ label, hint, counts: c, href, onClick }: OccupancyLinkProps) {
  if (!c || !c.total) return null;
  const pct = Math.round(occupancyRate(c) * 100);
  const seg = (n: number) => `${(n / c.total) * 100}%`;
  const body = (
    <>
      <div className="flex items-baseline justify-between gap-2 text-[13px]">
        <span className="truncate font-medium group-hover:underline">{label}</span>
        <span className="tnum text-muted">{pct}%</span>
      </div>
      {hint && <div className="truncate text-[11px] text-muted">{hint}</div>}
      <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-paper-2" aria-hidden>
        <span className="bg-busy" style={{ width: seg(c.busy) }} />
        <span className="bg-leaving" style={{ width: seg(c.leaving) }} />
        <span className="bg-booked" style={{ width: seg(c.booked) }} />
        <span className="bg-blocked" style={{ width: seg(c.blocked) }} />
      </div>
    </>
  );
  return href ? (
    <Link href={href} className="group mb-3 block">{body}</Link>
  ) : (
    <button type="button" onClick={onClick} className="group mb-3 block w-full text-left">{body}</button>
  );
}
