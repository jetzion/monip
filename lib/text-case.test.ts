import { describe, expect, it } from "vitest";

import { toLowerKeepingNames } from "./text-case";

describe("toLowerKeepingNames", () => {
  it("lower-cases words but capitalizes each sentence", () => {
    expect(toLowerKeepingNames("Canvas Tote Bag Dual Top Grab Handles")).toBe("Canvas tote bag dual top grab handles");
    expect(toLowerKeepingNames("sturdy Bag. great Gift! fun")).toBe("Sturdy bag. Great gift! Fun");
  });

  it("keeps known names as written, longest first, as whole words only", () => {
    const names = ["Celebrity X Cruises", "Celebrity", "Carnival"];
    expect(toLowerKeepingNames("CELEBRITY X CRUISES Canvas Collection for carnival", names)).toBe(
      "Celebrity X Cruises canvas collection for Carnival",
    );
    expect(toLowerKeepingNames("Carnivals Day", names)).toBe("Carnivals day");
  });

  it("keeps acronyms and words with digits", () => {
    expect(toLowerKeepingNames("Rose Gold USB Charger 18K Plated 3D Print")).toBe("Rose gold USB charger 18K plated 3D print");
    expect(toLowerKeepingNames("RFID Wallet in PREMIUM Leather")).toBe("RFID wallet in premium leather");
  });

  it("lower-cases all-capitals text instead of treating every word as an acronym", () => {
    expect(toLowerKeepingNames("PINK DIAMOND RING 18K")).toBe("Pink diamond ring 18K");
  });

  it("keeps punctuation, separators, and spacing", () => {
    expect(toLowerKeepingNames("Rings - Classic Allure (Gold-Tone)")).toBe("Rings - classic allure (gold-tone)");
  });
});
