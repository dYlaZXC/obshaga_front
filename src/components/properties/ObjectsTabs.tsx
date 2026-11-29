"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDormData } from "@/components/app/DormProvider";
import { cn } from "@/lib/cn";
import { isSubActive, PROPERTY_SECTIONS } from "@/components/app/nav";

/**
 * Sections of "Объекты" as tabs — on phones and tablets only; on desktop the
 * same sections sit under "Объекты" in the sidebar. They are links (each has
 * its own URL), so this is a nav with aria-current, not a tablist.
 */
export function ObjectsTabs() {
  const pathname = usePathname();
  const { allowed } = useDormData();
  if (allowed.length <= 1) return null;

  return (
    <nav aria-label="Разделы объектов" className="scrollbar-none -mx-4 mb-6 overflow-x-auto border-b border-line px-4 md:mx-0 md:px-0 lg:hidden">
      <ul className="flex gap-1">
        {PROPERTY_SECTIONS.map((t) => {
          const isActive = isSubActive(pathname, t);
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex h-11 items-center gap-2 px-3 text-sm font-medium whitespace-nowrap transition-colors",
                  "after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:transition-colors",
                  isActive ? "text-ink after:bg-ink" : "text-muted after:bg-transparent hover:text-ink-2 hover:after:bg-line-strong",
                )}>
                <t.icon size={16} strokeWidth={isActive ? 2.2 : 1.8} aria-hidden />
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
