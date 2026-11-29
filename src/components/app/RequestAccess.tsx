"use client";

import { CheckCircle2, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { PASSWORD_MIN, requestAccess } from "@/lib/live/django";

/**
 * «Запросить доступ»: a new administrator asks for an account. The system
 * administrator switches it on, then the dorm owner adds them in «Сотрудники».
 */
export function RequestAccess({ onBack }: { onBack: () => void }) {
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", password: "", message: "" });
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const [isSent, setSent] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setBusy(true);
    setError(null);
    const r = await requestAccess(form);
    setBusy(false);
    if (r.ok) setSent(true);
    else setError(r.error);
  };

  if (isSent) {
    return (
      <div className="grid gap-4" role="status">
        <CheckCircle2 size={28} className="text-free" aria-hidden />
        <h1 className="display text-[26px] font-medium">Заявка отправлена</h1>
        <p className="text-sm text-muted">
          Когда администратор системы включит учётную запись, войдите с {form.email.trim()} и вашим паролем.
          Сообщите этот email владельцу общежития — он добавит вас в «Сотрудники» и откроет нужные общежития.
        </p>
        <Button variant="primary" size="lg" isBlock onClick={onBack}>Ко входу</Button>
      </div>
    );
  }

  return (
    <>
      <h1 className="display text-[28px] font-medium">Запросить доступ</h1>
      <p className="mt-1.5 text-sm text-muted">Для администраторов общежития. Учётную запись включит администратор системы.</p>
      <form onSubmit={(e) => void submit(e)} noValidate className="mt-6 grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Имя"><Input value={form.firstName} onChange={set("firstName")} autoComplete="given-name" maxLength={150} autoFocus /></Field>
          <Field label="Фамилия"><Input value={form.lastName} onChange={set("lastName")} autoComplete="family-name" maxLength={150} /></Field>
        </div>
        <Field label="Email"><Input type="email" inputMode="email" value={form.email} onChange={set("email")} autoComplete="email" maxLength={254} /></Field>
        <Field label="Телефон" hint="Необязательно"><Input type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" maxLength={25} /></Field>
        <Field label="Пароль" hint={`Не короче ${PASSWORD_MIN} символов`}>
          <Input type="password" value={form.password} onChange={set("password")} autoComplete="new-password" maxLength={256} />
        </Field>
        <Field label="Где вы работаете" hint="Общежитие и имя владельца — чтобы вас быстрее нашли">
          <Input value={form.message} onChange={set("message")} maxLength={300} />
        </Field>
        {error && <p role="alert" className="rounded-md bg-debt-tint px-3 py-2 text-sm text-debt">{error}</p>}
        <Button type="submit" variant="primary" size="lg" isBlock disabled={isBusy} icon={<Send size={16} aria-hidden />}>
          {isBusy ? "Отправляем…" : "Отправить заявку"}
        </Button>
        <Button variant="ghost" isBlock onClick={onBack}>У меня есть учётная запись</Button>
      </form>
    </>
  );
}
