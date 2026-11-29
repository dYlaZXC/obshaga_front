import type { Metadata } from "next";
import { AppFrame } from "@/components/app/AppFrame";

/** The app is behind sign-in: only the landing (/) is for search engines. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Data is loaded in the browser (demo from localStorage, signed-in from
 * /api/dorms/snapshot), so app pages render on the client only and the
 * server shell shows a splash. Instant-navigation
 * validation cannot see such segments, so every page here sets
 * `instant = false` until it reads from the Django API on the server.
 */
export const instant = false;

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <AppFrame>{children}</AppFrame>;
}
