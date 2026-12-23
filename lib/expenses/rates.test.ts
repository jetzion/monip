import { expect, it } from "vitest";

import { mileageRate, ratedAmount, withRatedAmount } from "./rates";

const RATES = {
  mileageRates: [
    { from: "2026-07-01T12:00:00.000Z", rate: 0.76 },
    { from: "2026-01-01T12:00:00.000Z", rate: 0.725 },
  ],
  mealRates: [
    { place: "Miami", from: "2026-10-01T12:00:00.000Z", daily: 92 },
    { place: "Miami", from: "2027-10-01T12:00:00.000Z", daily: 95 },
    { place: "Cocoa Beach", from: "2026-10-01T12:00:00.000Z", daily: 74 },
  ],
};
const TRIP = { period: "trip", tripFrom: "2026-11-02T12:00:00.000Z", tripTo: "2026-11-05T12:00:00.000Z" } as const;
const MONTH = { period: "month" } as const;

it("uses the mileage rate in force on the day", () => {
  expect(["2025-12-31", "2026-06-30", "2026-07-01", "2027-01-05"].map((day) => mileageRate(RATES, day))).toEqual([null, 0.725, 0.76, 0.76]);
  expect(ratedAmount({ category: "mileage", date: "2026-06-30", miles: 33 }, TRIP, RATES)).toBe(23.93);
  expect(ratedAmount({ category: "mileage", date: "2026-06-30" }, TRIP, RATES)).toBeNull();
});

it("gives the place's daily rate, and 75% on the first and last day", () => {
  const allowance = (date: string, place = "Miami") => ratedAmount({ category: "perDiem", date, place }, TRIP, RATES);
  expect(["2026-11-02", "2026-11-03", "2026-11-05"].map((day) => allowance(day))).toEqual([69, 92, 69]);
  expect(allowance("2026-11-02", "Cocoa Beach")).toBe(55.5);
  expect(allowance("2026-09-30")).toBeNull();
  expect(allowance("2026-11-03", "Nowhere")).toBeNull();
  const monthly = { category: "perDiem", date: "2027-10-02", place: "Miami" } as const;
  expect(ratedAmount(monthly, MONTH, RATES)).toBe(95);
  expect(ratedAmount({ ...monthly, partialDay: true }, MONTH, RATES)).toBe(71.25);
});

it("replaces a typed amount, but only for mileage and allowances", () => {
  const sent = { date: "2026-11-03", place: "Miami", amount: 999, currency: "EUR", paidWith: "companyCard" };
  expect(withRatedAmount({ ...sent, category: "perDiem" as const }, TRIP, RATES)).toMatchObject({ amount: 92, currency: "USD", paidWith: "personalCash" });
  expect(withRatedAmount({ ...sent, category: "taxi" as const }, TRIP, RATES)).toMatchObject({ amount: 999, currency: "EUR" });
});
