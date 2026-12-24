import { describe, expect, it } from "vitest";

import { routeBetween } from "./port-locations";

describe("routeBetween", () => {
  it("goes by ground to a nearby port on the same land", () => {
    const route = routeBetween("Miami, Florida", "Port Canaveral, Florida")!;
    expect(route.air).toBe(false);
    expect(route.miles).toBeGreaterThan(170);
    expect(route.miles).toBeLessThan(200);
  });

  it("goes by air beyond 200 miles", () => {
    expect(routeBetween("Miami, Florida", "New York, New York")!.air).toBe(true);
  });

  it("goes by air across the sea, however near", () => {
    const route = routeBetween("Dover, England", "Zeebrugge (Bruges), Belgium")!;
    expect(route.air).toBe(true);
    expect(route.miles).toBeLessThan(100);
  });

  it("is null for a port without a location", () => {
    expect(routeBetween("Miami, Florida", "Atlantis")).toBeNull();
  });
});
