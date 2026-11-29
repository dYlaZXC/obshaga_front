"use client";

import { cn } from "@/lib/cn";
import { AlertCircle, CheckCircle2, Info, MessageCircle } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { ApartmentSheet } from "@/components/dialogs/ApartmentSheet";
import { BedSheet } from "@/components/dialogs/BedSheet";
import { BlockDialog } from "@/components/dialogs/BlockDialog";
import { CheckInDialog } from "@/components/dialogs/CheckInDialog";
import { EditResidentDialog, VoidPaymentDialog } from "@/components/dialogs/CorrectionDialogs";
import { EvictDialog, ExtendDialog, MoveDialog, PaymentDialog } from "@/components/dialogs/StayDialogs";
import { ResidentSheet } from "@/components/residents/ResidentSheet";
import { Empty } from "@/components/ui/Bits";
import { Sheet } from "@/components/ui/Sheet";
import { buildNotices, type Notice } from "@/lib/domain/notifications";
import { useBedLink, useResidentLink } from "@/lib/hooks/use-query-state";
import { FLAGS, STATUS } from "@/lib/status";
import { useToasts } from "@/lib/store/toast-store";
import { useUi } from "@/lib/store/ui-store";
import { CommandPalette } from "./CommandPalette";
import { useDormData } from "./DormProvider";

function DialogHost() {
  const dialog = useUi((s) => s.dialog);
  const close = useUi((s) => s.close);
  const { data } = useDormData();
  if (!dialog) return null;

  if (dialog.kind === "checkin") return <CheckInDialog key={`${dialog.bedId}-${dialog.mode}-${dialog.from}`} bedId={dialog.bedId} mode={dialog.mode} from={dialog.from} onClose={close} />;
  if (dialog.kind === "apartment") return <ApartmentSheet apartmentId={dialog.apartmentId} onClose={close} />;
  if (dialog.kind === "block") return <BlockDialog key={dialog.bedId} bedId={dialog.bedId} onClose={close} />;
  if (dialog.kind === "editResident") return <EditResidentDialog key={dialog.residentId} residentId={dialog.residentId} onClose={close} />;
  if (dialog.kind === "voidPayment") return <VoidPaymentDialog key={dialog.paymentId} paymentId={dialog.paymentId} onClose={close} />;
  // Stay may have just been ended by another action — never render a dialog for a missing stay.
  if (!data.stays.some((s) => s.id === dialog.stayId)) return null;
  const props = { stayId: dialog.stayId, onClose: close };
  switch (dialog.kind) {
    case "pay": return <PaymentDialog key={dialog.stayId} {...props} />;
    case "extend": return <ExtendDialog key={dialog.stayId} {...props} />;
    case "move": return <MoveDialog key={dialog.stayId} {...props} />;
    case "evict": return <EvictDialog key={dialog.stayId} {...props} />;
  }
}

/** Bed card lives in the URL (`?bed=`), so notifications and links can point at a bed. */
function BedHost() {
  const params = useSearchParams();
  const setBed = useBedLink();
  const id = params.get("bed");
  const { idx } = useDormData();
  if (!id || !idx.bedById.has(id)) return null;
  return <BedSheet key={id} bedId={id} onClose={() => setBed(null)} />;
}

function ResidentHost() {
  const params = useSearchParams();
  const setResident = useResidentLink();
  const id = params.get("r");
  const { idx } = useDormData();
  if (!id || !idx.residentById.has(id)) return null;
  return <ResidentSheet key={id} residentId={id} onClose={() => setResident(null)} />;
}

const NOTICE_ICON: Record<Notice["tone"], string> = {
  chat: "bg-ink text-paper",
  free: STATUS.free.badge,
  booked: STATUS.booked.badge,
  busy: STATUS.busy.badge,
  leaving: STATUS.leaving.badge,
  blocked: STATUS.blocked.badge,
  debt: FLAGS.debt.badge,
  dirty: FLAGS.dirty.badge,
};

const NOTICE_DOT: Record<Exclude<Notice["tone"], "chat">, string> = {
  free: STATUS.free.fill,
  booked: STATUS.booked.fill,
  busy: STATUS.busy.fill,
  leaving: STATUS.leaving.fill,
  blocked: STATUS.blocked.fill,
  debt: FLAGS.debt.marker,
  dirty: FLAGS.dirty.marker,
};

function NotificationsHost() {
  const isOpen = useUi((s) => s.isNotificationsOpen);
  const setOpen = useUi((s) => s.setNotifications);
  const { data, idx } = useDormData();
  const router = useRouter();
  const openResident = useResidentLink();
  const notices = useMemo(() => buildNotices(data, idx), [data, idx]);

  const go = (n: Notice) => {
    setOpen(false);
    if (n.href) router.push(n.href);
    else if (n.residentId) openResident(n.residentId);
  };

  return (
    <Sheet isOpen={isOpen} onClose={() => setOpen(false)} title="Уведомления" subtitle="Эти же уведомления приходят на телефон" width="440px">
      {notices.length === 0 ? <Empty title="Всё спокойно" icon={<CheckCircle2 size={20} />} /> : (
        <ul className="grid gap-1">
          {notices.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => go(n)} className="flex w-full items-start gap-3 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-paper-2/60">
                <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full", NOTICE_ICON[n.tone])}>
                  {n.tone === "chat" ? <MessageCircle size={15} /> : <span className={cn("size-2 rounded-full", NOTICE_DOT[n.tone])} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{n.title}</span>
                  <span className="block truncate text-xs text-muted">{n.detail}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  const dismiss = useToasts((s) => s.dismiss);
  const ref = useRef<HTMLDivElement>(null);

  // Open <dialog>s sit in the browser top layer, above any z-index.
  // A manual popover joins the top layer too; re-showing it raises it above them.
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    if (el.matches(":popover-open")) el.hidePopover();
    if (toasts.length) el.showPopover();
  }, [toasts]);

  return (
    <div ref={ref} popover="manual" aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-auto bottom-20 m-0 flex h-auto w-full flex-col items-center gap-2 overflow-visible border-0 bg-transparent p-0 px-4 lg:bottom-6">
      {toasts.map((t) => (
        <button key={t.id} type="button" onClick={() => dismiss(t.id)}
          className="pointer-events-auto flex animate-rise items-center gap-2.5 rounded-full bg-ink py-2.5 pr-5 pl-3.5 text-sm text-paper shadow-float">
          {t.tone === "ok" && <CheckCircle2 size={17} className="text-[#7fd6a8]" />}
          {t.tone === "error" && <AlertCircle size={17} className="text-[#ff9b8a]" />}
          {t.tone === "info" && <Info size={17} className="text-paper/60" />}
          {t.text}
        </button>
      ))}
    </div>
  );
}

export function Overlays() {
  return (
    <>
      <BedHost />
      <ResidentHost />
      <DialogHost />
      <NotificationsHost />
      <CommandPalette />
      <Toaster />
    </>
  );
}
