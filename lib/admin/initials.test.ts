import { describe, expect, it } from "vitest";

import { AVATAR_COLORS, avatarColor, initialsOf, initialsTextColor, TRAINER_COLOR_OPTIONS, trainerColor } from "./initials";

/** WCAG relative luminance of a "#rrggbb" colour. */
function luminance(hex: string): number {
  const channel = (index: number) => {
    const value = parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

/** WCAG contrast ratio between two "#rrggbb" colours. */
function contrast(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

describe("initialsOf", () => {
  it("uses the first letters of First name and Last name", () => {
    expect(initialsOf("Jack", "Etzion", "x@y.com")).toBe("JE");
    expect(initialsOf(" maria ", "de la Cruz")).toBe("MD");
    expect(initialsOf("Mary Ann", "Smith")).toBe("MS");
  });

  it("uses two letters of the only name given", () => {
    expect(initialsOf("Nicola", null)).toBe("NI");
    expect(initialsOf("", "Lee")).toBe("LE");
  });

  it("falls back to the email, then a question mark", () => {
    expect(initialsOf(null, null, "declan.smith@example.com")).toBe("DE");
    expect(initialsOf("", "", "")).toBe("?");
  });
});

describe("avatarColor", () => {
  it("gives the same user the same colour, and users different colours", () => {
    expect(avatarColor(7)).toBe(avatarColor("7"));
    const colours = new Set([1, 2, 3, 4, 5, 6].map(avatarColor));
    expect(colours.size).toBeGreaterThan(4);
  });

  it("keeps white initials readable on every colour", () => {
    for (const colour of AVATAR_COLORS) expect(contrast(colour, "#ffffff"), colour).toBeGreaterThanOrEqual(4.5);
  });
});

/** CIE Lab coordinates of a "#rrggbb" colour (D65). */
function lab(hex: string): number[] {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const xyz = [(0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883];
  const [x, y, z] = xyz.map((t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116));
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** How different two colours look (CIE76 delta E; about 25 or more reads as clearly different). */
function deltaE(first: string, second: string): number {
  const [a, b] = [lab(first), lab(second)];
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

describe("trainerColor", () => {
  it("uses the trainer's chosen colour", () => {
    expect(trainerColor(7, "teal")).toBe("#0f766e");
  });

  it("falls back to an automatic trainer colour from the id", () => {
    const hexes = TRAINER_COLOR_OPTIONS.map((option) => option.hex as string);
    expect(trainerColor(7, null)).toBe(trainerColor(7));
    expect(hexes).toContain(trainerColor(7, null));
    expect(hexes).toContain(trainerColor(7, "blue"));
    expect(new Set([1, 2, 3, 4, 5, 6].map((id) => trainerColor(id))).size).toBeGreaterThan(3);
  });

  it("keeps initials readable on every trainer colour: white on dark, near-black on light", () => {
    for (const { hex } of TRAINER_COLOR_OPTIONS) expect(contrast(hex, initialsTextColor(hex)), hex).toBeGreaterThanOrEqual(4.5);
    expect(initialsTextColor("#0f766e")).toBe("#ffffff");
    expect(initialsTextColor("#facc15")).toBe("#18181b");
  });

  it("offers colours that look clearly different from each other", () => {
    TRAINER_COLOR_OPTIONS.forEach((option, index) => {
      for (const other of TRAINER_COLOR_OPTIONS.slice(index + 1)) {
        expect(deltaE(option.hex, other.hex), `${option.label} vs ${other.label}`).toBeGreaterThanOrEqual(30);
      }
    });
  });
});
