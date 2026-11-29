import type { Metadata } from "next";
import { AddBuildingView } from "@/components/properties/new/AddBuildingView";

export const metadata: Metadata = { title: "Новый корпус" };
/** Client-only page (see the (app) layout). */
export const instant = false;

export default function Page() {
  return <AddBuildingView />;
}
