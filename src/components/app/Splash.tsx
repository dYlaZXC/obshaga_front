import { Logo } from "./Logo";

export function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center" role="status" aria-label="Загрузка">
      <div className="grid justify-items-center gap-4">
        <Logo />
        <div className="h-1 w-24 overflow-hidden rounded-full bg-paper-2">
          <div className="h-full w-1/3 animate-slide rounded-full bg-ink" />
        </div>
      </div>
    </div>
  );
}
