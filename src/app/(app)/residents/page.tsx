import type { Metadata } from "next";
import { ResidentsView } from "@/components/residents/ResidentsView";

export const metadata: Metadata = { title: "Жильцы" };
/** Client-only page (see the (app) layout). */
export const instant = false;

export default function Page() {
  return <ResidentsView />;
}
