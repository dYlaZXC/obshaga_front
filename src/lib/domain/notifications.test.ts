import { describe, expect, it } from "vitest";
import { seed } from "@/lib/mock/seed";
import { reminderText } from "@/lib/reminders";
import { buildNotices } from "./notifications";
import { buildIndex, debtors } from "./selectors";

const TODAY = "2026-11-28";
const data = seed(TODAY);
const idx = buildIndex(data, TODAY);

describe("buildNotices", () => {
  const notices = buildNotices(data, idx);

  it("puts dirty arrivals first, then unread chats linking to the chat", () => {
    const dirty = notices.filter((n) => n.tone === "dirty").length;
    const unread = data.chats.filter((c) => c.unread > 0).length;
    expect(notices.slice(0, dirty).every((n) => n.tone === "dirty")).toBe(true);
    expect(notices.slice(dirty, dirty + unread).every((n) => n.tone === "chat" && n.href?.startsWith("/chats?c="))).toBe(true);
  });

  it("caps debtor notices and links them to the resident", () => {
    const debt = notices.filter((n) => n.tone === "debt");
    expect(debt.length).toBeLessThanOrEqual(6);
    expect(debt.every((n) => n.residentId)).toBe(true);
  });

  it("has unique ids", () => {
    expect(new Set(notices.map((n) => n.id)).size).toBe(notices.length);
  });
});

describe("reminderText", () => {
  it("addresses the resident by first name and states the debt", () => {
    const row = debtors(idx)[0];
    const text = reminderText(row);
    expect(text).toContain(row.resident.fullName.split(" ")[1]);
    expect(text).toMatch(/₸/);
  });
});
