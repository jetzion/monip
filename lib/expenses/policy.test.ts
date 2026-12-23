import { describe, expect, it } from "vitest";

import type { ExpenseReport } from "../../payload-types";
import { reportWarnings } from "./policy";

const POLICY = { receiptFrom: 75, tripMargin: 2, submitWithin: 30, overEstimate: 20, overHotelRate: 25, mileageRates: [], mealRates: [{ place: "Miami", from: "2026-10-01T12:00:00.000Z", daily: 92 }] };
const NOW = new Date("2027-01-20T15:00:00Z");
const line = { id: "a", date: "2027-01-05T12:00:00.000Z", merchant: "Cab", amount: 20, currency: "USD" };
const report = (over: object) => ({ period: "trip", tripFrom: "2027-01-04", tripTo: "2027-01-08", lines: [line], ...over }) as unknown as ExpenseReport;
const texts = (over: object, others: object[] = [], now = NOW) => reportWarnings(report(over), others as ExpenseReport[], null, POLICY, now).map(({ text }) => text);
const dated = (date: string) => ({ lines: [{ ...line, date }] });

it("says nothing about an ordinary or unfinished report", () => {
  expect(texts({})).toEqual([]);
  expect(texts({ lines: [{ id: "a" }, { id: "b" }], tripFrom: null, tripTo: null })).toEqual([]);
});

it("warns outside the trip, beyond the margin", () => {
  for (const date of ["2027-01-02", "2027-01-10"]) expect(texts(dated(date)), date).toEqual([]);
  for (const date of ["2027-01-01", "2027-01-11"]) expect(texts(dated(date)), date).toEqual(["The date is outside the trip."]);
});

describe("late reports", () => {
  it("counts from the end of the trip", () => {
    expect(texts({}, [], new Date("2027-02-07T23:00:00Z"))).toEqual([]);
    expect(texts({}, [], new Date("2027-02-08T01:00:00Z"))).toEqual(["Submitted more than 30 days after the trip ended."]);
  });

  it("counts from each expense's date on a monthly report", () => {
    const month = { period: "month", tripFrom: null, tripTo: null, lines: [line, { ...line, id: "b", date: "2027-01-30" }] };
    expect(reportWarnings(report(month), [], null, POLICY, new Date("2027-02-10"))).toEqual([{ line: "a", text: "More than 30 days old when submitted." }]);
  });

  it("does not count the time a review took", () => {
    expect(texts({ history: [{ action: "submit", at: "2027-01-20T10:00:00Z" }] }, [], new Date("2027-06-01"))).toEqual([]);
  });
});

it("warns about the same purchase twice, here or on another report", () => {
  expect(texts({ lines: [line, { ...line, id: "b", merchant: " CAB " }] })).toHaveLength(2);
  expect(texts({ lines: [line, { ...line, id: "b", amount: 21 }] })).toEqual([]);
  expect(texts({}, [{ number: "EXP-2027-0009", lines: [{ ...line, id: "x" }] }])).toEqual(["Possible duplicate: also on EXP-2027-0009."]);
});

it("warns about a cost well above its estimate", () => {
  const comparison = { missing: [], rows: [{ label: "Hotel", category: "lodging", estimated: 600, claimed: 810, approved: null }] };
  expect(reportWarnings(report({}), [], comparison, POLICY, NOW)).toEqual([{ text: "Hotel: $810.00 claimed, more than 20% above the estimate of $600.00." }]);
});

it("warns about a hotel well above the port's usual rate", () => {
  const hotel = { port: "Miami, Florida", perNight: 200 };
  const over = (usdAmount: number, nights: number | null) => reportWarnings(report({ lines: [{ ...line, category: "lodging", usdAmount, nights }] }), [], null, POLICY, NOW, hotel).map(({ text }) => text);
  expect(over(500, 2)).toEqual([]);
  expect(over(501, null)).toEqual([]);
  expect(over(600, 2)).toEqual(["$300.00 a night, more than 25% above the usual $200.00 in Miami, Florida."]);
});

it("warns about a day of travel meals above the federal rate", () => {
  const meal = (id: string, usdAmount: number, place = "Miami") => ({ ...line, id, merchant: id, category: "travelMeal", usdAmount, place });
  expect(texts({ lines: [meal("a", 40), meal("b", 52)] })).toEqual([]);
  expect(texts({ lines: [meal("a", 40), meal("b", 53)] })).toEqual(["Meals while traveling on 5 Jan 2027: $93.00, above the federal rate of $92.00 for that day."]);
  expect(texts({ lines: [meal("a", 200, "Somewhere else")] })).toEqual([]);
});

it("warns about a meal allowance claimed on another report for the same day", () => {
  const allowance = { ...line, merchant: null, category: "perDiem", place: "Miami" };
  expect(texts({ lines: [allowance] }, [{ number: "EXP-2027-0009", lines: [{ ...allowance, place: "Tampa" }] }])).toEqual(["Possible duplicate: also on EXP-2027-0009."]);
});
