import type { Metadata } from "next";
import { ChatsView } from "@/components/chats/ChatsView";

export const metadata: Metadata = { title: "Чаты" };
/** Client-only page (see the (app) layout). */
export const instant = false;

export default function Page() {
  return <ChatsView />;
}
