"use client";

import { cn } from "@/lib/cn";
import { ChevronRight, UserPlus } from "lucide-react";
import { useDormData } from "@/components/app/DormProvider";
import { Avatar } from "@/components/ui/Bits";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useBedLink } from "@/lib/hooks/use-query-state";
import { BLOCK_REASON, CAPACITY_LABEL, STATUS } from "@/lib/status";
import { BedPip } from "@/components/ui/BedPip";
import { dateDay, money, relativeDay } from "@/lib/format";
import { useUi } from "@/lib/store/ui-store";
import type { BedView } from "@/lib/domain/selectors";
import { Segmented } from "@/components/ui/Segmented";
import { InventorySection } from "./InventorySection";
import { useDorm } from "@/lib/store/dorm-store";
import { toast } from "@/lib/store/toast-store";
import type { Gender } from "@/lib/types";

export function ApartmentSheet({ apartmentId, onClose }: { apartmentId: string; onClose: () => void }) {
  const { idx } = useDormData();
  const beds = idx.beds.filter((b) => b.apartment.id === apartmentId);
  const first = beds[0];
  if (!first) return null;

  const rooms = [...new Map(beds.map((b) => [b.room.id, b.room])).values()];
  const free = beds.filter((b) => b.status === "free").length;

  return (
    <Sheet isOpen onClose={onClose}
      title={`Квартира ${first.apartment.number}`}
      subtitle={`${first.building.name} · подъезд ${first.apartment.entrance} · ${first.apartment.floor} этаж · ${first.apartment.gender === "f" ? "женская" : "мужская"} · свободно ${free} из ${beds.length}`}>
      <div className="grid gap-4">
        <GenderSwitch apartmentId={apartmentId} gender={first.apartment.gender} />
        {rooms.map((room) => (
          <section key={room.id} className="overflow-hidden rounded-md border border-line">
            <header className="flex items-baseline justify-between bg-paper/60 px-4 py-2.5">
              <h3 className="text-sm font-semibold">Комната {room.index} <span className="font-normal text-muted">· {CAPACITY_LABEL[room.capacity]}</span></h3>
              <span className="tnum text-xs text-muted">{money(room.price)}/мес</span>
            </header>
            <ul className="divide-y divide-line">
              {beds.filter((b) => b.room.id === room.id).map((b) => <BedRow key={b.bed.id} b={b} />)}
            </ul>
          </section>
        ))}
        <InventorySection apartmentId={apartmentId} rooms={rooms} />
      </div>
    </Sheet>
  );
}

/** Owner only: men's or women's flat (refused while the other gender lives or is booked there). */
function GenderSwitch({ apartmentId, gender }: { apartmentId: string; gender: Gender }) {
  const isOwner = useDorm((s) => s.role === "owner");
  if (!isOwner) return null;
  const change = async (next: Gender) => {
    const r = await useDorm.getState().setApartmentGender({ apartmentId, gender: next });
    toast(r.ok ? `Квартира теперь ${next === "f" ? "женская" : "мужская"}` : r.error, r.ok ? "ok" : "error");
  };
  return (
    <Segmented look="track" label="Кто живёт в квартире" value={gender} onChange={(v) => void change(v)}
      options={[{ value: "m", label: "Мужская" }, { value: "f", label: "Женская" }]} />
  );
}

/** One line per bed: who/what is there, then every layer in words (WCAG 1.4.1). */
function layers(b: BedView, today: string): string[] {
  const out: string[] = [];
  if (b.stay?.checkOut && b.status === "leaving") out.push(b.stay.checkOut < today ? "выезд просрочен" : `выезд ${relativeDay(b.stay.checkOut, today)}`);
  else if (b.account && b.stay) out.push(`оплачено до ${dateDay(b.account.paidUntil)}`);
  if (b.hasDebt && b.account) out.push(`долг ${money(b.account.debt)}`);
  if (!b.stay && b.booking) out.push(`бронь с ${dateDay(b.booking.from)} · ${b.booking.fullName}`);
  if (b.status === "blocked" && b.block) out.push(`${BLOCK_REASON[b.block.reason].toLowerCase()} ${b.block.until ? `до ${dateDay(b.block.until)}` : "без срока"}`);
  if (b.isDirty) out.push("нужна уборка");
  return out;
}

function BedRow({ b }: { b: BedView }) {
  const openBed = useBedLink();
  const { open } = useUi.getState();
  const { today } = useDormData();
  const title = b.resident?.fullName ?? STATUS[b.status].label;
  const detail = layers(b, today);
  const canCheckIn = b.status === "free" || (b.status === "booked" && b.booking !== null && b.booking.from <= today);

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <button type="button" onClick={() => openBed(b.bed.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left"
        aria-label={`Место ${b.bed.index}: ${title}${detail.length ? `, ${detail.join(", ")}` : ""}. Открыть карточку места`}>
        <span className="tnum w-5 text-xs text-faint">{b.bed.index}</span>
        {b.resident ? <Avatar name={b.resident.fullName} size={34} /> : <BedPip status={b.status} isDirty={b.isDirty} className="h-[34px] w-[34px] rounded-full" />}
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{title}</span>
          {detail.length > 0 && (
            <span className={cn("block truncate text-xs", b.hasDebt ? "text-debt" : STATUS[b.status].text)}>{detail.join(" · ")}</span>
          )}
        </span>
      </button>
      {canCheckIn ? (
        <Button size="sm" variant={b.status === "booked" ? "primary" : "success"} icon={<UserPlus size={14} />} aria-label={`Заселить на место ${b.bed.index}`}
          onClick={() => open({ kind: "checkin", bedId: b.bed.id, mode: "checkin" })}>
          <span className="hidden sm:inline">Заселить</span>
        </Button>
      ) : (
        <ChevronRight size={16} className="text-faint" aria-hidden />
      )}
    </li>
  );
}
