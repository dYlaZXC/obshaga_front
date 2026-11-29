import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";

export const metadata: Metadata = {
  title: { absolute: "Общага — шахматка, жильцы и оплаты общежития в одном окне" },
  description: "Сервис для владельцев и администраторов общежитий: шахматка мест, заселение, оплаты через Kaspi, долги и WhatsApp жильцов.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: "Общага",
    title: "Общага — каждое место на своём месте",
    description: "Шахматка мест, заселение, оплаты через Kaspi, долги и WhatsApp жильцов — в одном окне.",
  },
};

export default function HomePage() {
  return <Landing />;
}
