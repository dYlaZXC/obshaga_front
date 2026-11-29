import type { Metadata } from "next";
import { BoardView } from "@/components/board/BoardView";

export const metadata: Metadata = { title: "Шахматка" };
/** Client-only page (see the (app) layout). */
export const instant = false;

export default function Page() {
  return <BoardView />;
}
