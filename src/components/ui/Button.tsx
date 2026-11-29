import { cn } from "@/lib/cn";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "success";
type Size = "sm" | "md" | "lg";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  isBlock?: boolean;
};

const VARIANT: Record<Variant, string> = {
  primary: "bg-ink text-paper hover:bg-ink-2 active:bg-black shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]",
  secondary: "bg-surface text-ink border border-line hover:border-line-strong hover:bg-white active:bg-paper",
  ghost: "text-ink-2 hover:bg-paper-2/70 active:bg-paper-2",
  danger: "bg-debt text-white hover:brightness-110 active:brightness-95",
  success: "bg-free text-white hover:brightness-110 active:brightness-95",
};

const SIZE: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-sm",
  md: "h-10 px-4 text-sm gap-2 rounded-[10px]",
  lg: "h-12 px-5 text-[15px] gap-2 rounded-md",
};

export function Button({ variant = "secondary", size = "md", icon, isBlock, className, children, type = "button", ...rest }: Props) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex select-none items-center justify-center font-medium whitespace-nowrap",
        "transition-[background-color,border-color,transform,filter] duration-(--duration-fast) active:scale-[0.98]",
        "disabled:opacity-45 disabled:active:scale-100",
        VARIANT[variant],
        SIZE[size],
        isBlock && "w-full",
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { label: string; badge?: number };

export function IconButton({ label, badge, className, children, type = "button", ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "relative inline-grid size-10 place-items-center rounded-[10px] text-ink-2",
        "transition-colors duration-(--duration-fast) hover:bg-paper-2/80 hover:text-ink active:bg-paper-2",
        className,
      )}
      {...rest}
    >
      {children}
      {badge ? (
        <span className="tnum absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-debt px-1 text-[10px] font-semibold text-white ring-2 ring-paper">
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </button>
  );
}
