/**
 * Kazakhstan numbers: +7 XXX XXX XX XX. Accepts 8/7/+7 prefixes or 10 bare digits.
 * Returns the canonical form, or `null` when the input is not a valid number.
 */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  const local = digits.length === 11 && (digits[0] === "7" || digits[0] === "8") ? digits.slice(1) : digits;
  if (local.length !== 10 || local[0] !== "7") return null;
  return `+7 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6, 8)} ${local.slice(8)}`;
}

/** Digits only, for wa.me links and search. */
export const phoneDigits = (phone: string): string => phone.replace(/\D/g, "");
