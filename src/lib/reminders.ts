import type { ResidentRow } from "@/lib/domain/selectors";
import { money } from "@/lib/format";
import { QUICK_REPLIES } from "@/lib/mock/templates";

const remind = QUICK_REPLIES.find((q) => q.id === "remind");

/** WhatsApp payment reminder for a debtor. In prod: an approved WA template. */
export function reminderText(row: ResidentRow): string {
  const first = row.resident.fullName.split(" ")[1] ?? row.resident.fullName;
  const ctx = { first, debt: money(row.totalDebt), address: row.place.building.address };
  return remind ? remind.text(ctx) : `${first}, напоминаем об оплате: ${ctx.debt}.`;
}
