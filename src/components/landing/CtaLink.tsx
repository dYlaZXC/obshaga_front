import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const LOOK = {
  primary: "bg-ink text-paper shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-ink-2 active:bg-black",
  secondary: "border border-line bg-surface text-ink hover:border-line-strong hover:bg-white active:bg-paper",
  light: "bg-paper text-ink hover:bg-white active:bg-paper-2",
  ghostLight: "border border-paper/25 text-paper hover:border-paper/60 hover:bg-paper/5",
} as const;

/** A link dressed as a button: the landing's calls to action. */
export function CtaLink({ href, look = "primary", size = "lg", icon, className, children }: {
  href: string;
  look?: keyof typeof LOOK;
  size?: "md" | "lg";
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href}
      className={cn(
        "group inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap transition-[background-color,border-color,transform] duration-(--duration-fast) active:translate-y-px",
        size === "lg" ? "h-12 rounded-md px-5 text-[15px]" : "h-10 rounded-[10px] px-4 text-sm",
        LOOK[look],
        className,
      )}>
      {children}
      {icon}
    </Link>
  );
}
