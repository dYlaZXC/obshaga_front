import type { Metadata } from "next";
import { NewPropertyView } from "@/components/properties/new/NewPropertyView";

export const metadata: Metadata = { title: "Новый объект" };
/** Client-only page (see the (app) layout). */
export const instant = false;

export default function Page() {
  return <NewPropertyView />;
}
