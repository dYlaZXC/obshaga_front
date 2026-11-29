import type { Metadata } from "next";
import { PropertySettingsView } from "@/components/properties/PropertySettingsView";

export const metadata: Metadata = { title: "Настройки объекта" };
/** Client-only page (see the (app) layout). */
export const instant = false;

export default function Page() {
  return <PropertySettingsView />;
}
