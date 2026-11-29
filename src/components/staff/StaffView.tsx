"use client";

import { Trash2, UserCog, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/app/AppShell";
import { useDormData } from "@/components/app/DormProvider";
import { Avatar, Empty } from "@/components/ui/Bits";
import { Button, IconButton } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { addStaff, listStaff, removeStaff, setStaffAccess, type Member } from "@/lib/live/api";
import { isDemoActive, useDorm } from "@/lib/store/dorm-store";
import { toast } from "@/lib/store/toast-store";
import type { Property } from "@/lib/types";

/**
 * «Сотрудники» (owner): who works in the organization and which dorms each
 * administrator sees. Accounts are not made here: a person asks for access on
 * the sign-in screen, the system administrator switches it on, then the owner
 * adds them by email (see dorms/staff.py for why).
 */
export function StaffView() {
  const role = useDorm((s) => s.role);
  const isDemo = useDorm(isDemoActive);

  let body;
  if (role !== "owner") body = <Empty icon={<UserCog size={20} />} title="Сотрудниками управляет владелец" />;
  else if (isDemo) {
    body = (
      <Empty icon={<UserCog size={20} />} title="В демо сотрудников нет">
        Войдите в свою учётную запись: здесь вы добавите администраторов и выберете, какие общежития они видят.
      </Empty>
    );
  } else body = <Staff />;

  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Организация" title="Сотрудники" />
      {body}
    </div>
  );
}

function Staff() {
  const { full } = useDormData();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await listStaff();
    if (r.ok) {
      setMembers(r.value.members);
      setError(null);
    } else setError(r.error);
  }, []);

  useEffect(() => {
    let isCurrent = true;
    void listStaff().then((r) => {
      if (!isCurrent) return;
      if (r.ok) setMembers(r.value.members);
      else setError(r.error);
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  if (error && !members) {
    return (
      <Empty icon={<UserCog size={20} />} title="Не удалось загрузить сотрудников">
        {error} <button type="button" className="underline underline-offset-4" onClick={() => void load()}>Повторить</button>
      </Empty>
    );
  }
  if (!members) return <p className="text-sm text-muted">Загружаем…</p>;

  return (
    <div className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-6">
      <AddMember properties={full.properties} onAdded={(m) => setMembers((list) => [...(list ?? []), m])} />
      <section aria-labelledby="staff-list" className="min-w-0 rounded-lg border border-line bg-surface shadow-card">
        <h2 id="staff-list" className="border-b border-line px-4 py-3 text-[15px] font-semibold md:px-5">В организации · {members.length}</h2>
        <ul className="divide-y divide-line">
          {members.map((m) => (
            <MemberRow key={m.id} member={m} properties={full.properties}
              onChange={(next) => setMembers((list) => list?.map((x) => (x.id === next.id ? next : x)) ?? null)}
              onRemoved={() => setMembers((list) => list?.filter((x) => x.id !== m.id) ?? null)} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function PropertyChecks({ properties, value, onChange, idPrefix }: { properties: Property[]; value: string[]; onChange: (ids: string[]) => void; idPrefix: string }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Какие общежития видит</legend>
      <div className="flex flex-wrap gap-2">
        {properties.map((p) => {
          const isOn = value.includes(p.id);
          return (
            <label key={p.id} htmlFor={`${idPrefix}-${p.id}`}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-sm has-[:checked]:border-ink has-[:checked]:bg-paper-2">
              <input id={`${idPrefix}-${p.id}`} type="checkbox" className="size-4 accent-ink" checked={isOn}
                onChange={() => onChange(isOn ? value.filter((x) => x !== p.id) : [...value, p.id])} />
              {p.name}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function AddMember({ properties, onAdded }: { properties: Property[]; onAdded: (m: Member) => void }) {
  const [email, setEmail] = useState("");
  const [propertyIds, setPropertyIds] = useState<string[]>(properties.length === 1 ? [properties[0].id] : []);
  const [isBusy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    if (propertyIds.length === 0) {
      toast("Выберите хотя бы одно общежитие", "error");
      return;
    }
    setBusy(true);
    const r = await addStaff({ email, propertyIds });
    setBusy(false);
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    toast(`${r.value.member.email} теперь администратор: вход по своему паролю`, "ok");
    onAdded(r.value.member);
    setEmail("");
  };

  return (
    <section aria-labelledby="staff-add" className="min-w-0 rounded-lg border border-line bg-surface p-4 shadow-card md:p-5">
      <h2 id="staff-add" className="text-[15px] font-semibold">Добавить администратора</h2>
      <ol className="mt-1 mb-3 grid list-inside list-decimal gap-0.5 text-xs text-muted">
        <li>Сотрудник на странице входа нажимает «Запросить доступ» и придумывает пароль.</li>
        <li>Администратор системы включает учётную запись.</li>
        <li>Вы добавляете его здесь по email и выбираете общежития.</li>
      </ol>
      <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-3">
        <Field label="Email сотрудника">
          <Input type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@company.kz" maxLength={254} />
        </Field>
        <PropertyChecks properties={properties} value={propertyIds} onChange={setPropertyIds} idPrefix="new" />
        <Button type="submit" variant="primary" className="justify-self-start" icon={<UserPlus size={16} />} disabled={isBusy || !email.trim()}>
          {isBusy ? "Добавляем…" : "Добавить"}
        </Button>
      </form>
    </section>
  );
}

function MemberRow({ member: m, properties, onChange, onRemoved }: {
  member: Member; properties: Property[]; onChange: (m: Member) => void; onRemoved: () => void;
}) {
  const [access, setAccess] = useState(m.propertyIds);
  const [isConfirming, setConfirming] = useState(false);
  const isChanged = [...access].sort().join() !== [...m.propertyIds].sort().join();

  const saveAccess = async () => {
    const r = await setStaffAccess(m.id, access);
    if (r.ok) onChange(r.value.member);
    toast(r.ok ? "Доступ сохранён" : r.error, r.ok ? "ok" : "error");
  };
  const remove = async () => {
    const r = await removeStaff(m.id);
    if (r.ok) onRemoved();
    toast(r.ok ? `${m.email} больше не видит общежития` : r.error, r.ok ? "ok" : "error");
  };

  return (
    <li className="grid gap-3 px-4 py-4 md:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={m.name} size={36} className="shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{m.name}{m.isYou ? " · вы" : ""}</span>
          <span className="block truncate text-xs text-muted">{m.email}{m.isActive ? "" : " · отключён"}</span>
        </span>
        <span className="shrink-0 rounded-full bg-paper-2 px-2.5 py-1 text-xs font-medium">{m.role === "owner" ? "Владелец" : "Администратор"}</span>
      </div>
      {m.role === "admin" && (
        <>
          <PropertyChecks properties={properties} value={access} onChange={setAccess} idPrefix={`m${m.id}`} />
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={!isChanged} onClick={() => void saveAccess()}>Сохранить доступ</Button>
            {isConfirming ? (
              <span className="ml-auto flex gap-1">
                <Button size="sm" variant="danger" onClick={() => void remove()}>Убрать доступ</Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Нет</Button>
              </span>
            ) : (
              <IconButton label={`Убрать ${m.email} из сотрудников`} onClick={() => setConfirming(true)} className="ml-auto size-8 text-muted hover:text-debt">
                <Trash2 size={15} />
              </IconButton>
            )}
          </div>
        </>
      )}
    </li>
  );
}
