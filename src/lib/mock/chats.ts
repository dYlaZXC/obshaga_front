import type { Chat, ChatMessage, DormData, ISODate } from "@/lib/types";
import { addDaysISO } from "@/lib/domain/dates";
import { computeAccount } from "@/lib/domain/billing";
import { money } from "@/lib/format";
import type { Rng } from "./prng";

type Line = [from: ChatMessage["from"], text: string, dayOffset: number, time: string];

const SCENARIOS: Record<string, (first: string, extra: string) => Line[]> = {
  debt: (first, amount) => [
    ["us", `${first}, здравствуйте! Напоминаем об оплате за проживание: ${amount}. Kaspi по номеру из договора. Спасибо!`, -2, "10:04"],
    ["them", "Здравствуйте, зарплата задержалась. Оплачу в пятницу, можно?", -2, "12:41"],
  ],
  paid: () => [
    ["them", "Добрый день! Оплата за месяц, вот чек", -1, "09:12"],
    ["us", "Получили, спасибо! Оплату отметили.", -1, "09:30"],
  ],
  leaving: () => [
    ["them", "Я съезжаю на этой неделе. Во сколько нужно освободить место?", -1, "19:22"],
    ["us", "До 12:00. Ключ оставьте на вахте, комнату примет админ.", -1, "19:40"],
    ["them", "Хорошо, спасибо", 0, "08:05"],
  ],
  repair: (_f, apt) => [
    ["them", `Добрый вечер. В ${apt} квартире не работает душ`, -1, "21:10"],
    ["us", "Добрый вечер! Мастер придёт завтра до обеда.", -1, "21:18"],
    ["them", "А можно пораньше, до 10? Мне на работу", 0, "07:44"],
  ],
  extend: () => [
    ["them", "Здравствуйте! Хочу продлить проживание ещё на 3 месяца", -3, "15:00"],
    ["us", "Здравствуйте! Продлили, всё в силе. Оплата как обычно, в день заезда.", -3, "15:20"],
    ["them", "Отлично, спасибо", -3, "15:21"],
  ],
  move: () => [
    ["them", "Есть место в двухместной? Хочу переехать, если можно", 0, "11:02"],
  ],
  promise: () => [
    ["them", "Добрый день, оплачу сегодня вечером", 0, "13:15"],
  ],
};

/** A message "today at 13:15" seen at 3 a.m. would be in the future: move it a day back. */
function notAfter(at: string, now: string): string {
  return at <= now ? at : `${addDaysISO(at.slice(0, 10), -1)}${at.slice(10)}`;
}

const UNREAD_LAST_FROM_THEM = new Set(["debt", "leaving", "repair", "move", "promise"]);

export function buildChats(data: DormData, rng: Rng, today: ISODate, now: string): Chat[] {
  const active = data.stays.filter((s) => !s.endedAt);
  const residents = new Map(data.residents.map((r) => [r.id, r]));
  const aptOfBed = (bedId: string) => {
    const roomId = data.beds.find((b) => b.id === bedId)?.roomId;
    const aptId = data.rooms.find((r) => r.id === roomId)?.apartmentId;
    return data.apartments.find((a) => a.id === aptId)?.number ?? 0;
  };
  const withDebt = active.filter((s) => computeAccount(s, data.payments, today).debt > 0);
  const leaving = active.filter((s) => s.checkOut && s.checkOut <= addDaysISO(today, 7));
  const others = active.filter((s) => !withDebt.includes(s) && !leaving.includes(s));

  const plan: [string, typeof active][] = [
    ["debt", withDebt.slice(0, 4)],
    ["leaving", leaving.slice(0, 2)],
    ["paid", others.slice(0, 5)],
    ["repair", others.slice(5, 7)],
    ["extend", others.slice(7, 9)],
    ["move", others.slice(9, 11)],
    ["promise", withDebt.slice(4, 6)],
  ];

  let n = 0;
  return plan.flatMap(([kind, stays]) =>
    stays.map((stay): Chat => {
      const r = residents.get(stay.residentId);
      const first = r?.fullName.split(" ")[1] ?? "";
      const extra = kind === "debt" ? money(computeAccount(stay, data.payments, today).debt) : String(aptOfBed(stay.bedId));
      const lines = SCENARIOS[kind](first, extra);
      const shift = -rng.int(0, 2);
      const messages = lines.map(([from, text, d, time]): ChatMessage => ({
        id: `m${++n}`,
        from,
        text,
        at: notAfter(`${addDaysISO(today, Math.min(0, d + shift))}T${time}:00`, now),
      }));
      const unread = UNREAD_LAST_FROM_THEM.has(kind) && lines[lines.length - 1][0] === "them" ? rng.int(1, 2) : 0;
      return { residentId: stay.residentId, unread, messages };
    }),
  );
}
