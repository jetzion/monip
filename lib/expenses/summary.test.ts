import { expect, it } from "vitest";

import type { ExportRow } from "./export";
import { summarize } from "./summary";

const row = (over: Partial<ExportRow>) =>
  ({ personId: 1, person: "Sam", category: "Taxi", date: "2027-01-05", paidOn: "2027-03-01", claimed: 10.1, approved: 10.1, toPayBack: 10.1, ...over }) as ExportRow;
const rows = [
  row({}),
  row({ claimed: 20.2, approved: 15.2, toPayBack: 0, category: "Hotel", date: "2026-12-30" }),
  row({ personId: 2, category: "Hotel", claimed: 100, approved: 100, toPayBack: 100 }),
];

it("adds up all expenses, with company card apart from what is paid back", () => {
  expect(summarize(rows, "expense").totals).toEqual({ expenses: 3, claimed: 130.3, approved: 125.3, companyCard: 15.2, toPayBack: 110.1 });
});

it("groups by person and category, largest first, keeping people with the same name apart", () => {
  const { people, categories } = summarize(rows, "expense");
  expect(people.map(({ label, approved }) => [label, approved])).toEqual([["Sam", 100], ["Sam", 25.3]]);
  expect(categories.map(({ label, expenses, approved }) => [label, expenses, approved])).toEqual([["Hotel", 2, 115.2], ["Taxi", 1, 10.1]]);
});

it("groups by month in order, by the expense's date or the day paid back", () => {
  expect(summarize(rows, "expense").months.map(({ label }) => label)).toEqual(["December 2026", "January 2027"]);
  expect(summarize(rows, "paid").months.map(({ label }) => label)).toEqual(["March 2027"]);
});

it("is empty without expenses", () => {
  expect(summarize([], "expense")).toEqual({ totals: { expenses: 0, claimed: 0, approved: 0, companyCard: 0, toPayBack: 0 }, people: [], categories: [], months: [] });
});
