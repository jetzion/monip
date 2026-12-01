import { describe, expect, it } from "vitest";

import { altFromFilename } from "./media-alt";

describe("altFromFilename", () => {
  it("removes the extension and keeps the rest of the name as-is", () => {
    expect(altFromFilename("Hero_jewelry-store.jpeg")).toBe("Hero_jewelry-store");
  });

  it("removes only the last extension", () => {
    expect(altFromFilename("factory.tour.v2.mp4")).toBe("factory.tour.v2");
  });

  it("keeps spaces, digits, and accented letters", () => {
    expect(altFromFilename("Café mug (2026).png")).toBe("Café mug (2026)");
  });

  it("handles a name without an extension", () => {
    expect(altFromFilename("tote(bag)")).toBe("tote(bag)");
  });
});
