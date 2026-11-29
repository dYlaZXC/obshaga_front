"use client";

import { Building2, Layers } from "lucide-react";
import Link from "next/link";
import { useDormData } from "./DormProvider";

/**
 * Which property the page shows. The property is picked in "Объекты", so with
 * several properties this is a link there; with one it is just the name.
 */
export function ScopeLink() {
  const { scope, allowed } = useDormData();
  const current = allowed.find((p) => p.id === scope);
  const name = current?.name ?? "Все объекты";
  const Icon = current ? Building2 : Layers;

  if (allowed.length <= 1) return <span className="truncate">{name}</span>;
  return (
    <Link href="/properties" title="Сменить объект"
      aria-label={`${name}. Сменить объект`}
      className="group inline-flex min-w-0 items-center gap-1 rounded-sm text-ink-2 underline-offset-4 transition-colors hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2">
      <Icon size={12} className="shrink-0" aria-hidden />
      <span className="truncate">{name}</span>
    </Link>
  );
}
