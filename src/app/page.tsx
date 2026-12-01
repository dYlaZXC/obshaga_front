import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";

export const metadata: Metadata = {
  title: { absolute: "Общага — система управления общежитиями" },
  description: "Система управления общежитиями: шахматка мест, заселение, учёт оплат и долгов, брони, уборка и ремонт, несколько объектов и сотрудников.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: "Общага",
    title: "Общага — каждое место под контролем",
    description: "Шахматка мест, заселение, оплаты и долги всех ваших общежитий — в одном окне.",
  },
};

export default function HomePage() {
  return <Landing />;
}
