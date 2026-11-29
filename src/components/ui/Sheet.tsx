"use client";

import { cn } from "@/lib/cn";
import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  /** `side` = right drawer on desktop, bottom sheet on phones. `center` = modal. */
  placement?: "side" | "center";
  width?: string;
  footer?: ReactNode;
  children: ReactNode;
};

/**
 * Built on native <dialog>.showModal(): the page behind becomes inert, focus
 * is trapped, Esc closes — no focus-trap library needed.
 */
export function Sheet({ isOpen, onClose, title, subtitle, placement = "side", width, footer, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Declared before showModal(), which moves focus into the dialog.
  // Hosts often unmount an open sheet, so the browser's own focus return
  // (which runs on close()) never fires: put focus back on the opener ourselves.
  // Kept in a ref: StrictMode re-runs effects, and by then focus is already inside.
  const openerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!isOpen) {
      openerRef.current = null;
      return;
    }
    const active = document.activeElement;
    if (!openerRef.current && active instanceof HTMLElement && !ref.current?.contains(active)) openerRef.current = active;
    return () => {
      const opener = openerRef.current;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [isOpen]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (isOpen && !el.open) el.showModal();
    if (!isOpen && el.open) el.close();
  }, [isOpen]);

  const isSide = placement === "side";

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={cn(
        "sheet fixed inset-0 h-dvh w-screen",
        isSide ? "flex items-end md:items-stretch md:justify-end" : "flex items-end justify-center md:items-center",
      )}
    >
      <div
        className={cn(
          "sheet-panel flex max-h-[92dvh] w-full flex-col overflow-hidden bg-surface shadow-float",
          "rounded-t-xl md:max-h-none",
          isSide
            ? "anim-side md:h-dvh md:rounded-none md:rounded-l-xl md:border-l md:border-line"
            : "anim-center md:max-h-[88dvh] md:rounded-xl",
        )}
        style={{ maxWidth: width ?? (isSide ? "520px" : "460px") }}
      >
        <div aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line-strong md:hidden" />
        <header className="flex shrink-0 items-start gap-3 px-5 pt-4 pb-3 md:px-6 md:pt-6">
          <div className="min-w-0 flex-1">
            {/* initial focus lands on the title, not on the close button */}
            <h2 id={titleId} tabIndex={-1} autoFocus className="display text-lg leading-tight font-semibold outline-none md:text-xl">
              {title}
            </h2>
            {subtitle ? <div className="mt-1 text-sm text-muted">{subtitle}</div> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-paper-2 hover:text-ink"
          >
            <X size={18} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 md:px-6">{isOpen ? children : null}</div>
        {footer && isOpen ? (
          <footer className="pb-safe shrink-0 border-t border-line bg-surface px-5 py-3 md:px-6">{footer}</footer>
        ) : null}
      </div>
    </dialog>
  );
}
