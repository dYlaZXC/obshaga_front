"use client";

import { cn } from "@/lib/cn";
import { Bell, Search, UserPlus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, type ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import { Kbd } from "@/components/ui/Bits";
import { buildNotices } from "@/lib/domain/notifications";
import { useDorm } from "@/lib/store/dorm-store";
import { useUi } from "@/lib/store/ui-store";
import type { Role } from "@/lib/types";
import { useDormData } from "./DormProvider";
import { ScopeLink } from "./ScopeLink";
import { isNavActive, navFor } from "./nav";
import { Sidebar, useNavBadges } from "./Sidebar";

function useShortcuts(role: Role) {
  const router = useRouter();
  const { allowed } = useDormData();
  const count = allowed.length;
  const setPalette = useUi((s) => s.setPalette);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette(true);
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
      if (e.key === "/") {
        e.preventDefault();
        setPalette(true);
      }
      const item = navFor(role, count).find((n) => n.shortcut === e.key);
      if (item) router.push(item.href);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, setPalette, role, count]);
}

function MobileNav({ role }: { role: Role }) {
  const pathname = usePathname();
  const badges = useNavBadges();
  const { allowed } = useDormData();
  const items = navFor(role, allowed.length);
  return (
    <nav aria-label="Основное меню" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/90 backdrop-blur-lg lg:hidden">
      <div className="mx-auto flex max-w-lg">
        {items.map((n) => {
          const active = isNavActive(pathname, n);
          const badge = n.href === "/chats" ? badges[n.href] : 0;
          return (
            <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className={cn("relative flex h-[58px] flex-1 flex-col items-center justify-center gap-1 text-[10.5px] font-medium", active ? "text-ink" : "text-muted")}>
              <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-paper-2")}>
                <n.icon size={20} strokeWidth={active ? 2.2 : 1.8} />
              </span>
              {n.shortLabel ?? n.label}
              {badge ? <span className="tnum absolute top-1.5 left-1/2 ml-2 grid h-4 min-w-4 place-items-center rounded-full bg-debt px-1 text-[9.5px] font-semibold text-white">{badge}</span> : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function TopActions() {
  const { setPalette, setNotifications, open } = useUi.getState();
  const unread = useNoticeCount();
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => setPalette(true)}
        className="hidden h-10 w-64 items-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-sm text-faint transition-colors hover:border-line-strong md:flex"
      >
        <Search size={16} />
        <span className="flex-1 truncate text-left">Жилец, телефон, кв.</span>
        <Kbd>⌘K</Kbd>
      </button>
      <IconButton label="Поиск" className="md:hidden" onClick={() => setPalette(true)}><Search size={19} /></IconButton>
      <IconButton label="Уведомления" badge={unread} onClick={() => setNotifications(true)}><Bell size={19} /></IconButton>
      <Button variant="primary" className="ml-1 hidden sm:inline-flex" icon={<UserPlus size={16} />} onClick={() => open({ kind: "checkin", bedId: null, mode: "checkin" })}>
        Заселить
      </Button>
      <IconButton label="Заселить" className="bg-ink text-paper hover:bg-ink-2 hover:text-paper sm:hidden" onClick={() => open({ kind: "checkin", bedId: null, mode: "checkin" })}>
        <UserPlus size={18} />
      </IconButton>
    </div>
  );
}

function useNoticeCount(): number {
  const { data, idx } = useDormData();
  return useMemo(() => buildNotices(data, idx).length, [data, idx]);
}

/**
 * `isScoped`: the page shows one property's data (or all of them), so the
 * header names which — as a link to "Объекты", where the property is picked.
 */
export function PageHeader({ eyebrow, title, isScoped = false, children }: { eyebrow?: ReactNode; title: ReactNode; isScoped?: boolean; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 -mx-4 mb-5 flex items-center gap-3 border-b border-transparent bg-paper/85 px-4 py-3 backdrop-blur-md md:static md:mx-0 md:mb-7 md:bg-transparent md:px-0 md:py-0 md:backdrop-blur-none">
      <div className="min-w-0 flex-1">
        {isScoped ? (
          <div className="eyebrow mb-1 flex min-w-0 items-center gap-1.5">
            {eyebrow ? <span className="hidden shrink-0 md:inline">{eyebrow}<span aria-hidden className="ml-1.5 text-faint">·</span></span> : null}
            <ScopeLink />
          </div>
        ) : eyebrow ? <div className="eyebrow mb-1 hidden md:block">{eyebrow}</div> : null}
        <h1 className="display truncate text-xl font-medium md:text-[30px] md:leading-tight">{title}</h1>
      </div>
      {children}
      <TopActions />
    </header>
  );
}

export function AppShell({ children, overlays }: { children: ReactNode; overlays: ReactNode }) {
  const role = useDorm((s) => s.role);
  useShortcuts(role);
  return (
    <div className="flex min-h-dvh">
      <Sidebar role={role} />
      <main className="min-w-0 flex-1 px-4 pb-28 md:px-8 md:pt-7 lg:pb-12 xl:px-10">
        <div className="w-full">{children}</div>
      </main>
      <MobileNav role={role} />
      {overlays}
    </div>
  );
}
