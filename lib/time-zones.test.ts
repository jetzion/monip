import { describe, expect, it } from "vitest";

import { MAJOR_CITIES, timeZoneOptions } from "./time-zones";
import { isTimeZone } from "./training/time";

// A winter day: no daylight saving in the northern hemisphere.
const options = timeZoneOptions(new Date("2026-01-15T12:00:00Z"));
const find = (zone: string) => options.find((option) => option.value === zone);

describe("timeZoneOptions", () => {
  it("lists every zone with its offset, city, and name", () => {
    expect(options.length).toBeGreaterThan(300);
    expect(find("Europe/Rome")?.label).toBe("(UTC+1) Rome, Milan, Genoa, Civitavecchia · Europe/Rome");
    expect(find("Asia/Kolkata")?.label).toBe("(UTC+5:30) Kolkata, Delhi, Mumbai, Bangalore · Asia/Kolkata");
    expect(find("America/Buenos_Aires")?.label).toBe("(UTC-3) Buenos Aires · America/Buenos_Aires");
    expect(find("UTC")?.label).toBe("(UTC) UTC · UTC");
  });

  it("shows renamed zones under today's name", () => {
    expect(find("Asia/Calcutta")).toBeUndefined();
    expect(find("Europe/Kyiv")?.label).toBe("(UTC+2) Kyiv · Europe/Kyiv");
  });

  it("names major cities under the zone they use", () => {
    expect(find("America/New_York")?.label).toContain("Miami");
    expect(Object.keys(MAJOR_CITIES).every((zone) => isTimeZone(zone) && find(zone))).toBe(true);
  });

  it("runs west to east", () => {
    const offsets = options.map((option) => option.offsetMinutes);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    expect(find("Asia/Kolkata")?.offsetMinutes).toBe(330);
    expect(find("America/New_York")?.offsetMinutes).toBe(-300);
  });
});
