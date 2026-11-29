"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { DEMO_TTL_MS } from "@/lib/demo";
import { useDorm } from "@/lib/store/dorm-store";
import { Logo } from "@/components/app/Logo";

/** /demo: opens the demo (no account needed) and goes into the app. */
export function DemoEntry() {
  const router = useRouter();
  useEffect(() => {
    useDorm.getState().unlock(DEMO_TTL_MS);
    router.replace("/home");
  }, [router]);

  return (
    <main className="grid min-h-dvh place-items-center">
      <div className="grid justify-items-center gap-4" role="status">
        <Logo />
        <p className="text-sm text-muted">Открываем демо…</p>
      </div>
    </main>
  );
}
