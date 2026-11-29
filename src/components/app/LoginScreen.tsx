"use client";

import { Eye, EyeOff, LogIn, PlayCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import { DEMO_TTL_MS } from "@/lib/demo";
import { useDorm } from "@/lib/store/dorm-store";
import { useSession } from "@/lib/store/session-store";
import { Logo } from "./Logo";
import { RequestAccess } from "./RequestAccess";

/**
 * Sign-in for staff (email + password, checked by the Django backend) and a
 * way into the demo for people who are just looking.
 */
export function LoginScreen() {
  const signIn = useSession((s) => s.signIn);
  const openDemo = useDorm((s) => s.unlock);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isShown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const [isRequesting, setRequesting] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    if (!email.trim() || !password) {
      setError("Введите email и пароль");
      return;
    }
    setBusy(true);
    setError(null);
    const problem = await signIn(email, password);
    setBusy(false);
    // a real sign-in ends any demo left on in this tab
    if (!problem) useDorm.getState().lock();
    if (problem) {
      setError(problem);
      setPassword("");
    }
  };

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-ink p-12 text-paper lg:flex lg:flex-col lg:justify-between">
        <Logo tone="light" />
        <BedMosaic />
        <div className="relative max-w-md">
          <p className="display text-[40px] leading-[1.05] font-medium">Каждое место —<br />на своём месте.</p>
          <p className="mt-4 text-[15px] text-paper/60">Шахматка, жильцы, оплаты и WhatsApp в одном окне. Для владельца и администраторов.</p>
        </div>
      </section>

      <section className="flex flex-col items-center justify-center px-6 py-10">
        <div className="w-full max-w-[360px]">
          <div className="mb-10 lg:hidden"><Logo /></div>
          {isRequesting ? <RequestAccess onBack={() => setRequesting(false)} /> : <>
          <h1 className="display text-[28px] font-medium">Вход</h1>
          <p className="mt-1.5 text-sm text-muted">Для владельца и администраторов общежития</p>

          <form onSubmit={submit} noValidate className={cn("mt-8 grid gap-4", error && "motion-safe:animate-shake")} aria-describedby={error ? "login-error" : undefined}>
            <Field label="Email">
              <Input type="email" name="email" autoComplete="username" inputMode="email" autoFocus
                value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.kz" aria-invalid={Boolean(error)} />
            </Field>
            <Field label="Пароль">
              <span className="relative block">
                <Input type={isShown ? "text" : "password"} name="password" autoComplete="current-password"
                  value={password} onChange={(e) => setPassword(e.target.value)} className="pr-11" aria-invalid={Boolean(error)} />
                <button type="button" onClick={() => setShown((v) => !v)} aria-pressed={isShown}
                  aria-label={isShown ? "Скрыть пароль" : "Показать пароль"}
                  className="absolute inset-y-0 right-1 my-auto grid size-9 place-items-center rounded-md text-muted transition-colors hover:bg-paper-2 hover:text-ink">
                  {isShown ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
                </button>
              </span>
            </Field>

            {error && <p id="login-error" role="alert" className="rounded-md bg-debt-tint px-3 py-2 text-sm text-debt">{error}</p>}

            <Button type="submit" variant="primary" size="lg" isBlock disabled={isBusy} icon={<LogIn size={17} aria-hidden />}>
              {isBusy ? "Входим…" : "Войти"}
            </Button>
          </form>

          <div className="my-7 flex items-center gap-3 text-xs text-faint" aria-hidden>
            <span className="h-px flex-1 bg-line" />или<span className="h-px flex-1 bg-line" />
          </div>

          <Button isBlock size="lg" icon={<PlayCircle size={17} aria-hidden />} onClick={() => openDemo(DEMO_TTL_MS)}>
            Посмотреть демо
          </Button>
          <p className="mt-3 text-center text-xs text-muted">Три общежития с жильцами, бронями и оплатами — без регистрации</p>
          <p className="mt-6 text-center text-sm text-muted">
            Нет учётной записи?{" "}
            <button type="button" onClick={() => setRequesting(true)} className="font-medium text-ink underline underline-offset-4">Запросить доступ</button>
          </p>
          </>}
        </div>
      </section>
    </main>
  );
}

/** Decorative: a floor plan of beds slowly filling up. */
function BedMosaic() {
  const cells = Array.from({ length: 168 }, (_, i) => {
    const r = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const v = Math.abs(r);
    return v < 0.1 ? "bg-free" : v < 0.15 ? "bg-debt" : v < 0.2 ? "bg-leaving" : v < 0.25 ? "bg-booked" : "bg-paper/15";
  });
  return (
    <div aria-hidden className="absolute inset-x-12 top-1/2 grid -translate-y-1/2 grid-cols-[repeat(21,1fr)] gap-1.5 opacity-80 [mask-image:linear-gradient(to_bottom,transparent,black_25%,black_60%,transparent)]">
      {cells.map((c, i) => (
        <span key={i} className={cn("aspect-[3/4] rounded-[3px]", c)} />
      ))}
    </div>
  );
}
