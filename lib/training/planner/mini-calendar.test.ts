import { describe, expect, it } from "vitest";

import { marksOnDays, monthsFrom, type CalendarMark } from "./mini-calendar";

const mark = (key: string, first: string, last: string, kind: CalendarMark["kind"]): CalendarMark => ({
  key,
  first,
  last,
  kind,
  color: "#000",
  label: key,
});

describe("monthsFrom", () => {
  it("lists consecutive months from the first day's month, across a year end", () => {
    expect(monthsFrom("2026-12-19", 4)).toEqual(["2026-12", "2027-01", "2027-02", "2027-03"]);
  });
});

describe("marksOnDays", () => {
  it("puts multi-day marks on each day they cover, selected first", () => {
    const marks = [
      mark("s1", "2026-12-02", "2026-12-02", "scheduled"),
      mark("p1", "2026-12-01", "2026-12-03", "proposed"),
      mark("p2", "2026-12-02", "2026-12-02", "selected"),
    ];
    const byDay = marksOnDays(marks, ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]);
    expect(byDay.get("2026-12-01")!.map((m) => m.key)).toEqual(["p1"]);
    expect(byDay.get("2026-12-02")!.map((m) => m.key)).toEqual(["p2", "p1", "s1"]);
    expect(byDay.get("2026-12-03")!.map((m) => m.key)).toEqual(["p1"]);
    expect(byDay.get("2026-12-04")).toEqual([]);
  });
});
