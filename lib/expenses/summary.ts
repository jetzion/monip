import type { ExportParams, ExportRow } from "./export";
import { toCents } from "./rates";

export type Totals = { expenses: number; claimed: number; approved: number; companyCard: number; toPayBack: number };
export type SummaryRow = Totals & { key: string; label: string };
export type Summary = { totals: Totals; people: SummaryRow[]; categories: SummaryRow[]; months: SummaryRow[] };

const months = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

function totalsOf(rows: ExportRow[]): Totals {
  const sum = (amount: (row: ExportRow) => number) => toCents(rows.reduce((total, row) => total + amount(row), 0));
  return {
    expenses: rows.length,
    claimed: sum((row) => row.claimed),
    approved: sum((row) => row.approved),
    companyCard: sum((row) => row.approved - row.toPayBack),
    toPayBack: sum((row) => row.toPayBack),
  };
}

const groupBy = (rows: ExportRow[], keyOf: (row: ExportRow) => string, labelOf: (row: ExportRow) => string): SummaryRow[] =>
  [...Map.groupBy(rows, keyOf)].map(([key, own]) => ({ key, label: labelOf(own[0]), ...totalsOf(own) }));

const largestFirst = (a: SummaryRow, b: SummaryRow) => b.approved - a.approved || a.label.localeCompare(b.label);

/** The exported expenses added up by person and category, largest first, and by month in order. */
export function summarize(rows: ExportRow[], by: ExportParams["by"]): Summary {
  const month = (row: ExportRow) => (by === "paid" ? row.paidOn : row.date).slice(0, 7);
  return {
    totals: totalsOf(rows),
    people: groupBy(rows, (row) => String(row.personId ?? row.person), (row) => row.person).sort(largestFirst),
    categories: groupBy(rows, (row) => row.category, (row) => row.category).sort(largestFirst),
    months: groupBy(rows, month, (row) => months.format(new Date(`${month(row)}-01T12:00:00Z`))).sort((a, b) => a.key.localeCompare(b.key)),
  };
}
