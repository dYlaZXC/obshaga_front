import clsx, { type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** clsx + tailwind-merge: later classes win (`hidden` overrides a base `inline-flex`). */
export const cn = (...inputs: ClassValue[]): string => twMerge(clsx(inputs));
