import { describe, expect, it } from "vitest";

import { compareWithEstimate, type EstimatedSession, overEstimate } from "./compare";

const travel = { departureDate: "2027-01-04", returnDate: "2027-01-06", airTravel: true };
const session = (amounts: Record<string, number>, over = {}) =>
  ({
    id: 1,
    title: "Ship X",
    travel,
    estimate: { acknowledgedAt: "2027-01-01T00:00:00Z", lines: Object.entries(amounts).map(([item, amount]) => ({ item, amount })) },
    ...over,
  }) as unknown as EstimatedSession;
const line = (category: string, usdAmount: number, over = {}) => ({ category, usdAmount, ...over }) as never;

describe("compareWithEstimate", () => {
  it("sets each cost beside its category, and gathers the rest", () => {
    const { rows } = compareWithEstimate([line("airfare", 455), line("lodging", 400), line("lodging", 410), line("travelMeal", 30), line("parking", 12.5)], [session({ flight: 420, hotel: 600, rideshare: 80 })])!;
    expect(rows.map(({ label, estimated, claimed }) => [label, estimated, claimed])).toEqual([
      ["Flight", 420, 455],
      ["Hotel", 600, 810],
      ["Taxi or rideshare", 80, 0],
      ["Everything else", null, 42.5],
    ]);
  });

  it("adds up several sessions and names trips without an estimate", () => {
    const comparison = compareWithEstimate([], [session({ flight: 100.1 }), session({ flight: 200.2 }), session({}, { title: "Ship Y", estimate: {} })])!;
    expect(comparison.rows[0].estimated).toBe(300.3);
    expect(comparison.missing).toEqual(["Ship Y"]);
  });

  it("has nothing to compare without a trip", () => {
    expect(compareWithEstimate([line("taxi", 5)], [])).toBeNull();
    expect(compareWithEstimate([line("taxi", 5)], [session({}, { travel: {}, estimate: {} })])).toBeNull();
  });

  it("shows approved amounts once approved", () => {
    const rows = compareWithEstimate([line("airfare", 455, { approvedAmount: 420 }), line("airfare", 10, { approvedAmount: 0 })], [session({ flight: 400 })])!.rows;
    expect(rows[0]).toMatchObject({ claimed: 465, approved: 420 });
  });
});

describe("overEstimate", () => {
  const over = (claimed: number, sessions = [session({ hotel: 600 })]) => overEstimate(compareWithEstimate([line("lodging", claimed), line("taxi", 900)], sessions), 20).map(({ label }) => label);

  it("starts just above the percentage, and leaves out costs nobody estimated", () => {
    expect(over(720)).toEqual([]);
    expect(over(720.01)).toEqual(["Hotel"]);
  });

  it("says nothing while an estimate is missing", () => {
    expect(over(5000, [session({ hotel: 600 }), session({}, { estimate: {} })])).toEqual([]);
  });
});
