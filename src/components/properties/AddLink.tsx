import { Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** "+ Корпус" / "+ Добавить объект" in a page header: an icon on phones, icon and words from md up. */
export function AddLink({ href, label, text, icon }: { href: string; label: string; text: string; icon?: ReactNode }) {
  return (
    <Link href={href} aria-label={label}
      className="inline-flex size-10 shrink-0 items-center justify-center gap-2 rounded-[10px] border border-line bg-surface text-sm font-medium shadow-card transition-colors hover:border-line-strong hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 md:w-auto md:px-4">
      {icon ?? <Plus size={16} aria-hidden />}<span className="hidden md:inline">{text}</span>
    </Link>
  );
}
