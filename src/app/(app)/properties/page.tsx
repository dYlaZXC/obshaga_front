import type { Metadata } from "next";
import { PropertiesView } from "@/components/properties/PropertiesView";

export const metadata: Metadata = { title: "Объекты" };
/** Client-only page (see the (app) layout). */
export const instant = false;

export default function Page() {
  return <PropertiesView />;
}
