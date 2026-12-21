import { describe, expect, it } from "vitest";

import { phoneError, turnsOff } from "./account";

describe("turnsOff", () => {
  it("is true only when an active (or new) account is set to inactive", () => {
    expect(turnsOff(false, true)).toBe(true);
    expect(turnsOff(false, undefined)).toBe(true);
    expect(turnsOff(false, false)).toBe(false);
    expect(turnsOff(true, false)).toBe(false);
    expect(turnsOff(undefined, true)).toBe(false);
  });
});

describe("phoneError", () => {
  it("accepts empty and common phone formats", () => {
    expect(phoneError("")).toBe(true);
    expect(phoneError(null)).toBe(true);
    expect(phoneError("+1 305 555 0100")).toBe(true);
    expect(phoneError("(305) 555-0100")).toBe(true);
    expect(phoneError("+44 20 7946.0958")).toBe(true);
  });

  it("refuses letters and too few digits", () => {
    expect(phoneError("call me")).toMatch(/Use digits/);
    expect(phoneError("12345")).toMatch(/Use digits/);
  });
});
