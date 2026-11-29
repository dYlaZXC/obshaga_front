"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { isDemoActive, useDorm } from "@/lib/store/dorm-store";
import { useSession } from "@/lib/store/session-store";
import { AppShell } from "./AppShell";
import { DormProvider } from "./DormProvider";
import { LiveError, NoProperties, OrganizationSetup } from "./LiveScreens";
import { LoginScreen } from "./LoginScreen";
import { Splash } from "./Splash";
import { Overlays } from "./Overlays";

/** Signed-in data older than this is refreshed when the tab comes back. */
const STALE_MS = 60_000;

/** The demo flag and the role live in localStorage: read them before deciding anything. */
function useStoreHydration(): boolean {
  const [isHydrated, setHydrated] = useState(false);
  useEffect(() => {
    let cancelled = false;
    // Corrupt JSON in storage must not leave the splash spinning forever.
    Promise.resolve(useDorm.persist.rehydrate())
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return isHydrated;
}

function Shell({ source, children }: { source: "demo" | "live"; children: ReactNode }) {
  return (
    <DormProvider source={source} fallback={<Splash />}>
      <Suspense fallback={<Splash />}>
        <AppShell overlays={<Overlays />}>{children}</AppShell>
      </Suspense>
    </DormProvider>
  );
}

/** Other admins change things too: refresh when the user comes back to the tab. */
function useRefreshOnReturn() {
  useEffect(() => {
    const onVisible = () => {
      const { live, loadLive } = useDorm.getState();
      if (document.visibilityState === "visible" && live.status === "ready" && Date.now() - live.loadedAt > STALE_MS) void loadLive({ quiet: true });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
}

/** Signed in: the user's organization and properties from Django. */
function LiveGate({ children }: { children: ReactNode }) {
  const live = useDorm((s) => s.live);
  const role = useDorm((s) => s.role);
  const loadLive = useDorm((s) => s.loadLive);
  const pathname = usePathname();
  useRefreshOnReturn();

  useEffect(() => {
    if (live.status === "idle") void loadLive();
  }, [live.status, loadLive]);

  if (live.status === "idle" || live.status === "loading") return <Splash />;
  if (live.status === "error") return <LiveError message={live.error} onRetry={() => void loadLive()} />;
  if (!live.organization) return <OrganizationSetup />;
  if (!live.data) return <LiveError message={null} onRetry={() => void loadLive()} />;
  const isAddingFirst = role === "owner" && pathname.startsWith("/properties/new");
  if (live.data.properties.length === 0 && !isAddingFirst) return <NoProperties role={role} />;
  return <Shell source="live">{children}</Shell>;
}

/** Demo visitors get the seeded demo; signed-in staff their own data; everyone else the sign-in screen. */
function Gate({ children }: { children: ReactNode }) {
  const isDemo = useDorm(isDemoActive);
  const status = useSession((s) => s.status);
  const check = useSession((s) => s.check);
  const hasLive = useDorm((s) => s.live.status !== "idle");
  const dropLive = useDorm((s) => s.dropLive);

  useEffect(() => {
    if (!isDemo && status === "checking") void check();
  }, [isDemo, status, check]);
  // a session that ended (sign-out, expiry) must not leave its data behind for the next user
  useEffect(() => {
    if (status === "signed-out" && hasLive) dropLive();
  }, [status, hasLive, dropLive]);

  if (isDemo) return <Shell source="demo">{children}</Shell>;
  if (status === "checking") return <Splash />;
  if (status === "signed-out") return <LoginScreen />;
  return <LiveGate>{children}</LiveGate>;
}

export function AppFrame({ children }: { children: ReactNode }) {
  const isHydrated = useStoreHydration();
  if (!isHydrated) return <Splash />;
  return <Gate>{children}</Gate>;
}
