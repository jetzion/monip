import { describe, expect, it } from "vitest";

import { isEmptyReading, parseReading } from "./reading";

const now = new Date("2026-12-22T12:00:00Z");
const reply = (over: object = {}) =>
  JSON.stringify({
    merchant: " Joe's  Diner ",
    date: "2026-12-20",
    currency: "usd",
    total: 23.1,
    category: "travelMeal",
    items: [{ description: "Burger", amount: 18 }, { description: "Tax", amount: 5.1 }],
    ...over,
  });

describe("parseReading", () => {
  it("reads a receipt, also inside a code block", () => {
    const expected = { merchant: "Joe's Diner", date: "2026-12-20", amount: 23.1, currency: "USD", category: "travelMeal" };
    expect(parseReading(reply(), now)).toMatchObject(expected);
    expect(parseReading(`\`\`\`json\n${reply()}\n\`\`\``, now)).toMatchObject({ ...expected, items: [{ description: "Burger", amount: 18 }, { description: "Tax", amount: 5.1 }] });
  });

  it("drops what it cannot use, keeping the rest", () => {
    expect(parseReading(reply({ date: "2027-05-01", category: "yacht", total: -4 }), now)).toMatchObject({ merchant: "Joe's Diner", date: null, category: null, amount: null });
    expect(parseReading(reply({ date: "20/12/2026", items: [{ description: "", amount: 2 }, { description: "Tea", amount: "3" }, null] }), now)).toMatchObject({ date: null, items: [] });
  });

  it("does not take an unknown currency for dollars", () => {
    expect(parseReading(reply({ currency: "XYZ" }), now)).toMatchObject({ amount: null, currency: null });
    expect(parseReading(reply({ currency: null }), now)).toMatchObject({ amount: null, currency: null });
  });

  it("keeps discounts and rounds to cents", () => {
    expect(parseReading(reply({ items: [{ description: "Coupon", amount: -2.005 }] }), now)?.items[0].amount).toBeCloseTo(-2, 1);
  });

  it("refuses a reply that is not a reading", () => {
    expect(parseReading("I cannot read this.", now)).toBeNull();
    expect(isEmptyReading(parseReading("{}", now)!)).toBe(true);
    expect(isEmptyReading(parseReading(reply(), now)!)).toBe(false);
  });
});
