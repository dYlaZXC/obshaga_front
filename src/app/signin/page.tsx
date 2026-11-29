import type { Metadata } from "next";
import { SignInEntry } from "@/components/landing/SignInEntry";

export const metadata: Metadata = { title: "Вход", robots: { index: false, follow: true } };
/** Client-only: the demo switch lives in the browser tab (sessionStorage). */
export const instant = false;

export default function SignInPage() {
  return <SignInEntry />;
}
