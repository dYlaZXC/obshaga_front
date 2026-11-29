import { money } from "@/lib/format";
import { PRICE_BY_CAPACITY } from "./pricing";

export const PRICE_BY_CAPACITY_TEXT = Object.entries(PRICE_BY_CAPACITY)
  .map(([cap, price]) => `${cap}-местная — ${money(price)}`)
  .join(", ");

export interface QuickReply {
  id: string;
  label: string;
  text: (ctx: { first: string; debt: string; address: string }) => string;
}

/** Quick replies for the chat composer. In prod these become WhatsApp templates. */
export const QUICK_REPLIES: QuickReply[] = [
  { id: "remind", label: "Напомнить об оплате", text: ({ first, debt }) => `${first}, здравствуйте! Напоминаем об оплате за проживание: ${debt}. Спасибо!` },
  { id: "paid", label: "Оплата получена", text: () => "Получили оплату, спасибо!" },
  { id: "master", label: "Мастер придёт", text: () => "Мастер придёт завтра до 12:00." },
  { id: "free", label: "Есть места", text: () => `Здравствуйте! Есть свободные места: ${PRICE_BY_CAPACITY_TEXT} в месяц. Когда удобно посмотреть?` },
  { id: "address", label: "Адрес", text: ({ address }) => `Ждём вас по адресу: ${address}, вход со двора. Позвоните, как подойдёте.` },
];
