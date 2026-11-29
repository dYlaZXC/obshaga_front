import { describe, expect, it } from "vitest";
import { isActive, isNavActive, isSubActive, navFor, PROPERTY_SECTIONS } from "./nav";

const hrefs = (role: "owner" | "admin", n: number) => navFor(role, n).map((i) => i.href);

describe("navFor", () => {
  it("links straight to the board when the user has one property", () => {
    expect(hrefs("admin", 1)).toEqual(["/home", "/board", "/residents", "/chats"]);
  });

  it("replaces the board with the properties table when there are several", () => {
    expect(hrefs("owner", 2)).toEqual(["/home", "/properties", "/residents", "/money", "/chats", "/staff"]);
  });

  it("keeps owner-only items away from admins", () => {
    expect(hrefs("admin", 3)).not.toContain("/money");
    expect(hrefs("admin", 3)).not.toContain("/staff");
  });
});

describe("isNavActive", () => {
  const properties = navFor("owner", 2)[1];

  it("lights up 'Объекты' on the board of a property", () => {
    expect(isNavActive("/board", properties)).toBe(true);
    expect(isNavActive("/properties", properties)).toBe(true);
    expect(isNavActive("/residents", properties)).toBe(false);
  });

  it("matches home only exactly", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/board", "/")).toBe(false);
  });
});

describe("Объекты sub-sections", () => {
  it("are list, analytics and board, and only the exact page is active", () => {
    expect(PROPERTY_SECTIONS.map((s) => s.href)).toEqual(["/properties", "/properties/analytics", "/board"]);
    const [list, analytics] = PROPERTY_SECTIONS;
    expect(isSubActive("/properties/analytics", analytics)).toBe(true);
    expect(isSubActive("/properties/analytics", list)).toBe(false);
  });

  it("hang off 'Объекты' only — a single-property menu has none", () => {
    expect(navFor("owner", 2)[1].children).toBe(PROPERTY_SECTIONS);
    expect(navFor("admin", 1).some((n) => n.children)).toBe(false);
  });
});
