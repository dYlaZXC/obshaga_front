import { describe, expect, it } from "vitest";
import { dormsPath } from "./django-session";

describe("dormsPath", () => {
  it("maps the allowed endpoints to Django", () => {
    expect(dormsPath(["snapshot"])).toBe("/api/v1/dorms/snapshot/");
    expect(dormsPath(["actions", "checkIn"])).toBe("/api/v1/dorms/actions/checkIn/");
    expect(dormsPath(["properties"])).toBe("/api/v1/dorms/properties/");
    expect(dormsPath(["properties", "12", "buildings"])).toBe("/api/v1/dorms/properties/12/buildings/");
  });

  it("refuses anything else", () => {
    for (const p of [[], ["..", "common"], ["actions"], ["actions", "a", "b"], ["actions", "../x"], ["snapshot", ""], ["admin"], ["properties", "x", "buildings"], ["properties", "1", "rooms"]]) {
      expect(dormsPath(p)).toBeNull();
    }
  });
});
