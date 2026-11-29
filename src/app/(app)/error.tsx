"use client";

import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/app/Logo";
import { isDemoActive, useDorm } from "@/lib/store/dorm-store";

/** Last line of defence: broken saved data must never brick the app. */
export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const isDemo = isDemoActive(useDorm.getState());
  // Demo: reseed in memory (and in storage, best effort). Signed in: load again from the server.
  const resetData = () => {
    useDorm.getState().reset();
    reset();
  };

  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="grid max-w-sm justify-items-center gap-4 text-center">
        <Logo />
        <h1 className="display mt-4 text-2xl font-medium">Что-то пошло не так</h1>
        <p className="text-sm text-muted">
          {isDemo
            ? "Попробуйте ещё раз. Если ошибка повторяется, сбросьте демо-данные — они хранятся только в этом браузере."
            : "Попробуйте ещё раз. Если ошибка повторяется, загрузите данные с сервера заново — ничего не потеряется."}
        </p>
        <div className="mt-2 flex gap-2">
          <Button onClick={reset}>Повторить</Button>
          <Button variant="primary" icon={<RotateCcw size={15} />} onClick={resetData}>{isDemo ? "Сбросить данные" : "Загрузить заново"}</Button>
        </div>
      </div>
    </main>
  );
}
