"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDorm } from "@/lib/store/dorm-store";
import { Logo } from "@/components/app/Logo";

/**
 * /signin: «Войти» on the landing. Ends a demo left on in this tab, then goes
 * into the app: the sign-in screen, or straight in when already signed in.
 */
export function SignInEntry() {
  const router = useRouter();
  useEffect(() => {
    useDorm.getState().lock();
    router.replace("/home");
  }, [router]);

  return (
    <main className="grid min-h-dvh place-items-center">
      <div className="grid justify-items-center gap-4" role="status">
        <Logo />
        <p className="text-sm text-muted">Открываем вход…</p>
      </div>
    </main>
  );
}
