"use client";

import { ArrowRight, Building2, LogOut, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { useDorm } from "@/lib/store/dorm-store";
import { useSession } from "@/lib/store/session-store";
import type { Role } from "@/lib/types";
import { Logo } from "./Logo";

/** First steps after signing in, before there is a board to show. */
function Step({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  const user = useSession((s) => s.user);
  const signOut = useSession((s) => s.signOut);
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] px-6 py-6">
      <header className="flex items-center justify-between gap-3">
        <Logo />
        <span className="flex min-w-0 items-center gap-2 text-sm text-muted">
          <span className="hidden truncate sm:inline">{user?.email}</span>
          <Button size="sm" variant="ghost" icon={<LogOut size={14} aria-hidden />} onClick={() => void signOut()}>Выйти</Button>
        </span>
      </header>
      <section className="grid place-items-center">
        <div className="w-full max-w-[420px] animate-rise">
          <div className="eyebrow">{eyebrow}</div>
          <h1 className="display mt-2 text-[30px] leading-tight font-medium">{title}</h1>
          {children}
        </div>
      </section>
    </main>
  );
}

/** Signed in, but not in any organization yet: start one and become its owner. */
export function OrganizationSetup() {
  const startOrganization = useDorm((s) => s.startOrganization);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    if (name.trim().length < 2) {
      setError("Название — хотя бы 2 символа");
      return;
    }
    setBusy(true);
    setError(null);
    const r = await startOrganization(name);
    setBusy(false);
    if (!r.ok) setError(r.error);
  };

  return (
    <Step eyebrow="Шаг 1 из 2" title="Как называется ваша организация?">
      <p className="mt-2 text-sm text-muted">Это ТОО или ИП, которому принадлежат общежития. Вы станете владельцем и сможете добавить администраторов.</p>
      <form onSubmit={(e) => void submit(e)} noValidate className="mt-7 grid gap-4">
        <Field label="Название организации">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="ТОО «Общага»" maxLength={120} autoFocus aria-invalid={Boolean(error)} />
        </Field>
        {error && <p role="alert" className="rounded-md bg-debt-tint px-3 py-2 text-sm text-debt">{error}</p>}
        <Button type="submit" variant="primary" size="lg" isBlock disabled={isBusy} icon={<ArrowRight size={17} aria-hidden />}>
          {isBusy ? "Создаём…" : "Продолжить"}
        </Button>
      </form>
    </Step>
  );
}

/** An organization with no properties (owner: add one) or an admin who was not given any. */
export function NoProperties({ role }: { role: Role }) {
  const organization = useDorm((s) => s.live.organization);
  if (role !== "owner") {
    return (
      <Step eyebrow={organization?.name ?? "Организация"} title="Вам ещё не открыли ни одного общежития">
        <p className="mt-2 text-sm text-muted">Попросите владельца дать вам доступ к объекту. После этого обновите страницу.</p>
      </Step>
    );
  }
  return (
    <Step eyebrow={`${organization?.name ?? "Организация"} · шаг 2 из 2`} title="Добавьте первое общежитие">
      <p className="mt-2 text-sm text-muted">Опишите корпуса — этажи, подъезды, квартиры и комнаты. Все места появятся сами, пустые и с ценами.</p>
      <Link href="/properties/new"
        className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-ink px-5 text-[15px] font-medium text-paper transition-colors hover:bg-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2">
        <Building2 size={17} aria-hidden />Добавить объект
      </Link>
    </Step>
  );
}

/** The snapshot did not load: say why and offer to try again. */
export function LiveError({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  return (
    <Step eyebrow="Ошибка" title="Не удалось загрузить данные">
      <p role="alert" className="mt-2 text-sm text-muted">{message ?? "Сервер не ответил."}</p>
      <Button className="mt-7" variant="primary" size="lg" isBlock icon={<RotateCcw size={16} aria-hidden />} onClick={onRetry}>Повторить</Button>
    </Step>
  );
}
