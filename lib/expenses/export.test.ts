import ExcelJS from "exceljs";
import { expect, it } from "vitest";

import type { ExpenseReport } from "../../payload-types";
import { exportRows, readExportParams, taxTotals } from "./export";
import { EXPENSE_CATEGORIES } from "./options";
import { taxFor } from "./tax";
import { expensesWorkbook } from "./workbook";

const line = { id: "a", date: "2026-11-03T12:00:00.000Z", category: "businessMeal", merchant: "Bistro", people: "Ana", amount: 40, currency: "USD", usdAmount: 40, approvedAmount: 33.33, paidWith: "personalCard" };
const report = (over: object = {}) =>
  ({
    number: "EXP-2026-0002",
    claimantName: "Sam",
    status: "paid",
    paidOn: "2026-12-01T12:00:00.000Z",
    sessions: [{ id: 1, title: "Training" }, 7],
    history: [{ action: "submit", at: "2026-11-05T10:00:00Z" }, { action: "approve", at: "2026-11-06T10:00:00Z" }],
    lines: [line, { ...line, id: "b", date: "2026-11-01T12:00:00.000Z", category: "taxi", merchant: "=Cab", currency: "EUR", usdAmount: 45, approvedAmount: 45, paidWith: "companyCard" }],
    ...over,
  }) as unknown as ExpenseReport;
const NOVEMBER = { from: "2026-11-01", to: "2026-11-30", by: "expense" } as const;

it("reads the dates, or says what is wrong", () => {
  const read = (query: string) => readExportParams(new URLSearchParams(query));
  expect(read("from=2026-11-01&to=2026-11-30&by=paid")).toEqual({ from: "2026-11-01", to: "2026-11-30", by: "paid" });
  expect(read("from=2026-11-01")).toHaveProperty("error");
  expect(read("from=2026-11-02&to=2026-11-01")).toHaveProperty("error");
});

it("gives one row per expense, oldest first, with what to pay back", () => {
  const [cab, meal] = exportRows([report()], NOVEMBER);
  expect(cab).toMatchObject({ paidTo: "=Cab", taxCategory: "Travel", rate: 1.125, approved: 45, deductibleAmount: 45, toPayBack: 0 });
  expect(meal).toMatchObject({ training: "Training", people: "Ana", deductible: 0.5, claimed: 40, approved: 33.33, deductibleAmount: 16.67, toPayBack: 33.33, approvedOn: "2026-11-06", paidOn: "2026-12-01" });
});

it("goes by the expense's date or the day it was paid back", () => {
  const december = { from: "2026-12-01", to: "2026-12-31" };
  expect(exportRows([report()], { ...december, by: "expense" })).toEqual([]);
  expect(exportRows([report()], { ...december, by: "paid" })).toHaveLength(2);
  expect(exportRows([report()], { ...NOVEMBER, to: "2026-11-01" })).toHaveLength(1);
});

it("has a tax category for every expense category", () => {
  for (const { value } of EXPENSE_CATEGORIES) expect(taxFor(value), value).not.toBeNull();
});

it("leaves the deductible total open where the accountant decides", () => {
  const rows = exportRows([report({ lines: [line, { ...line, id: "c", category: "miscellaneous" }] })], NOVEMBER);
  expect(taxTotals(rows)).toEqual([
    { name: "Meals", approved: 33.33, deductible: 16.67 },
    { name: "Other expenses", approved: 33.33, deductible: null },
  ]);
});

it("writes dates and amounts as such, and never a formula", async () => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load((await expensesWorkbook(exportRows([report()], NOVEMBER))).buffer as ArrayBuffer);
  const sheet = workbook.getWorksheet("Expenses")!;
  const headers = (sheet.getRow(1).values as string[]).slice(1);
  const cell = (header: string) => sheet.getRow(2).getCell(headers.indexOf(header) + 1);
  expect(cell("Expense date").value).toEqual(new Date("2026-11-01"));
  expect(cell("Approved (USD)").value).toBe(45);
  expect(cell("Paid to").type).toBe(ExcelJS.ValueType.String);
  expect(workbook.getWorksheet("Tax categories")!.rowCount).toBe(3);
});
