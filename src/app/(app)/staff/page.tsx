import type { Metadata } from "next";
import { StaffView } from "@/components/staff/StaffView";

export const metadata: Metadata = { title: "Сотрудники" };
/** Client-only page (see the (app) layout). */
export const instant = false;

export default function Page() {
  return <StaffView />;
}
