import type { Metadata } from "next";
import { HomeView } from "@/components/home/HomeView";

export const metadata: Metadata = { title: "Главная" };
/** Client-only page (see the (app) layout). */
export const instant = false;

export default function HomePage() {
  return <HomeView />;
}
