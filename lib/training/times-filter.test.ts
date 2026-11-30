import { describe, expect, it } from "vitest";

import { comboMatchesTimes, matchesTimes, toTimesFilter } from "./times-filter";

const both = { arrival: "07:00", departure: "17:00" };
const arrivalOnly = { arrival: "07:00", departure: null };
const departureOnly = { arrival: "", departure: "17:00" };
const none = { arrival: null, departure: "" };

describe("matchesTimes", () => {
  it("Arrival and Departure keeps only sailings with both times", () => {
    expect([both, arrivalOnly, departureOnly, none].map((sailing) => matchesTimes(sailing, "both"))).toEqual([true, false, false, false]);
  });

  it("Either keeps sailings with at least one time", () => {
    expect([both, arrivalOnly, departureOnly, none].map((sailing) => matchesTimes(sailing, "either"))).toEqual([true, true, true, false]);
  });

  it("All keeps every sailing", () => {
    expect([both, arrivalOnly, departureOnly, none].map((sailing) => matchesTimes(sailing, "all"))).toEqual([true, true, true, true]);
  });
});

describe("comboMatchesTimes", () => {
  const withBoth = { withBoth: true, withEither: true };
  const withOne = { withBoth: false, withEither: true };
  const withNone = { withBoth: false, withEither: false };

  it("follows the upcoming sailings of each cruise line, ship, and port", () => {
    expect([withBoth, withOne, withNone].map((combo) => comboMatchesTimes(combo, "both"))).toEqual([true, false, false]);
    expect([withBoth, withOne, withNone].map((combo) => comboMatchesTimes(combo, "either"))).toEqual([true, true, false]);
    expect([withBoth, withOne, withNone].map((combo) => comboMatchesTimes(combo, "all"))).toEqual([true, true, true]);
  });
});

describe("toTimesFilter", () => {
  it("reads a saved choice and defaults to Arrival and Departure", () => {
    expect(toTimesFilter("either")).toBe("either");
    expect(toTimesFilter("all")).toBe("all");
    expect(toTimesFilter(undefined)).toBe("both");
    expect(toTimesFilter("something else")).toBe("both");
  });
});
