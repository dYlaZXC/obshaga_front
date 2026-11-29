import type { Metadata } from "next";
import { DemoEntry } from "@/components/landing/DemoEntry";

export const metadata: Metadata = { title: "Демо", robots: { index: false, follow: true } };
/** Client-only: the demo lives in the browser (localStorage). */
export const instant = false;

export default function DemoPage() {
  return <DemoEntry />;
}
