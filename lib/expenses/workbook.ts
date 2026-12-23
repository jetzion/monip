import ExcelJS from "exceljs";

import { type ExportRow, taxTotals } from "./export";

type Kind = "text" | "day" | "money" | "percent" | "rate";
const FORMATS: Record<Kind, string | undefined> = { text: undefined, day: "yyyy-mm-dd", money: "#,##0.00", percent: "0%", rate: "0.000000" };

const COLUMNS: [keyof ExportRow, string, number, Kind][] = [
  ["report", "Report", 15, "text"],
  ["person", "Person", 20, "text"],
  ["purpose", "Report purpose", 28, "text"],
  ["training", "Training", 36, "text"],
  ["date", "Expense date", 13, "day"],
  ["group", "Group", 22, "text"],
  ["category", "Category", 28, "text"],
  ["taxCategory", "Tax category", 28, "text"],
  ["deductible", "Deductible share", 11, "percent"],
  ["paidTo", "Paid to", 28, "text"],
  ["description", "Description or purpose", 36, "text"],
  ["people", "People present", 28, "text"],
  ["amount", "Original amount", 12, "money"],
  ["currency", "Currency", 9, "text"],
  ["rate", "Exchange rate", 11, "rate"],
  ["claimed", "Claimed (USD)", 12, "money"],
  ["approved", "Approved (USD)", 12, "money"],
  ["deductibleAmount", "Deductible (USD)", 12, "money"],
  ["paidWith", "Paid with", 14, "text"],
  ["toPayBack", "To pay back (USD)", 12, "money"],
  ["status", "Status", 11, "text"],
  ["approvedOn", "Approved on", 13, "day"],
  ["paidOn", "Paid back on", 13, "day"],
  ["reference", "Payment reference", 20, "text"],
];

function addSheet(workbook: ExcelJS.Workbook, name: string, columns: [string, string, number, Kind][]) {
  const sheet = workbook.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = columns.map(([key, header, width, kind]) => ({ key, header, width, style: { numFmt: FORMATS[kind] } }));
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).alignment = { wrapText: true, vertical: "top" };
  return sheet;
}

/** Every expense on one sheet, and totals by tax category on another. */
export async function expensesWorkbook(rows: ExportRow[]): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  const expenses = addSheet(workbook, "Expenses", COLUMNS);
  const days = COLUMNS.filter(([, , , kind]) => kind === "day").map(([key]) => key);
  for (const row of rows) {
    expenses.addRow({ ...row, ...Object.fromEntries(days.map((key) => [key, row[key] ? new Date(String(row[key])) : null])) });
  }
  expenses.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLUMNS.length } };

  const totals = addSheet(workbook, "Tax categories", [
    ["name", "Tax category", 32, "text"],
    ["approved", "Approved (USD)", 16, "money"],
    ["deductible", "Deductible (USD)", 16, "money"],
    ["note", "Note", 60, "text"],
  ]);
  for (const total of taxTotals(rows)) totals.addRow({ ...total, note: total.deductible === null ? "The accountant decides what is deductible." : "" });
  return new Uint8Array(await workbook.xlsx.writeBuffer());
}
