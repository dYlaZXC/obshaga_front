import type { Metadata } from "next";
import { MoneyView } from "@/components/money/MoneyView";

export const metadata: Metadata = { title: "Деньги" };
/** Client-only page (see the (app) layout). */
export const instant = false;

export default function Page() {
  return <MoneyView />;
}
