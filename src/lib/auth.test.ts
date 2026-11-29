import { describe, expect, it } from "vitest";
import { loginFailure, MESSAGES, readCredentials, toSessionUser } from "./auth";

const DJANGO_USER = { id: 7, email: "owner@example.com", first_name: "Айгерим", last_name: "Сатпаева", role: "employee" };

describe("readCredentials", () => {
  it("normalises the email and rejects what is not worth sending", () => {
    expect(readCredentials({ email: " Owner@Example.com ", password: "x" })).toEqual({ email: "owner@example.com", password: "x" });
    expect(readCredentials({ email: "nope", password: "x" })).toBeNull();
    expect(readCredentials({ email: "a@b.kz", password: "" })).toBeNull();
    expect(readCredentials("text")).toBeNull();
  });
});

describe("toSessionUser / loginFailure", () => {
  it("keeps what the app needs from Django's user", () => {
    expect(toSessionUser(DJANGO_USER)).toEqual({ id: 7, email: "owner@example.com", name: "Айгерим Сатпаева" });
    expect(toSessionUser({ id: 1, email: "a@b.kz" })?.name).toBe("a@b.kz");
    expect(toSessionUser({ email: "a@b.kz" })).toBeNull();
  });

  it("does not tell an unknown email from a wrong password", () => {
    expect(loginFailure(404, { error: "user_not_found" })).toBe(MESSAGES.badCredentials);
    expect(loginFailure(401, { error: "Неверный email или пароль." })).toBe(MESSAGES.badCredentials);
    expect(loginFailure(403, { error: "pending_activation" })).toBe(MESSAGES.pending);
    expect(loginFailure(429, null)).toBe(MESSAGES.tooMany);
    expect(loginFailure(500, null)).toBe(MESSAGES.unavailable);
  });
});
