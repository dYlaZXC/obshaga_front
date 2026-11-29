import { describe, expect, it } from "vitest";
import { firstError } from "./api";

describe("firstError", () => {
  it("reads the app's and DRF's error shapes", () => {
    expect(firstError({ error: "Место занято" })).toBe("Место занято");
    expect(firstError({ detail: "Нет доступа" })).toBe("Нет доступа");
    expect(firstError({ name: ["Объект с таким названием уже есть"] })).toBe("Объект с таким названием уже есть");
    expect(firstError({ buildings: [{ floors: ["Не больше 40"] }] })).toBe("Не больше 40");
    expect(firstError(null)).toBeNull();
  });
});
