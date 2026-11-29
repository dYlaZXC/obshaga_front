import type { Role } from "@/lib/types";

/**
 * Who may see what. The UI hides; Django must enforce the same rules on the API.
 * - seeDebt: anyone who takes payments (owner, admin) — the debt amount on a bed.
 * - seeFinance: the money section and totals — owner only.
 */
export const can = {
  seeDebt: (role: Role): boolean => role === "owner" || role === "admin",
  seeFinance: (role: Role): boolean => role === "owner",
};
