import type { Metadata } from "next";
import { ImportView } from "@/components/residents/ImportView";

export const metadata: Metadata = { title: "Импорт жильцов" };
/** Client-only page (see the (app) layout). */
export const instant = false;

export default function Page() {
  return <ImportView />;
}
