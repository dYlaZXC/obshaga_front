import type { Metadata } from "next";
import { AnalyticsView } from "@/components/analytics/AnalyticsView";

export const metadata: Metadata = { title: "Аналитика" };
/** Client-only page (see the (app) layout). */
export const instant = false;

export default function Page() {
  return <AnalyticsView />;
}
