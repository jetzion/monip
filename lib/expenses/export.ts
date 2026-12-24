import type { ExpenseReport } from "../../payload-types";
import { idOf } from "./hooks";
import { EXPENSE_CATEGORIES } from "./options";
import { toCents } from "./rates";
import { taxFor } from "./tax";
import { categoryLabel, dayValue, lineName, paidWithLabel, statusLabel } from "./view";

export const EXPORT_BY = [
  { label: "Date of the expense", value: "expense" },
  { label: "Date paid back", value: "paid" },
] as const;
export type ExportParams = { from: string; to: string; by: "expense" | "paid" };

export type ExportRow = {
  report: string;
  /** Tells apart people with the same name; null once the account is deleted. */
  personId: number | null;
  person: string;
  purpose: string;
  training: string;
  date: string;
  group: string;
  category: string;
  taxCategory: string;
  /** From 0 to 1; null when the accountant decides. */
  deductible: number | null;
  paidTo: string;
  description: string;
  people: string;
  amount: number | null;
  currency: string;
  /** US dollars for one unit of the currency. */
  rate: number | null;
  claimed: number;
  approved: number;
  deductibleAmount: number | null;
  paidWith: string;
  toPayBack: number;
  status: string;
  approvedOn: string;
  paidOn: string;
  reference: string;
};

const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** The dates in the address, or what is wrong with them. */
export function readExportParams(params: URLSearchParams): ExportParams | { error: string } {
  const [from, to] = [params.get("from") ?? "", params.get("to") ?? ""];
  if (!isDay(from) || !isDay(to)) return { error: "Choose the first and last day." };
  if (to < from) return { error: "The last day is before the first." };
  return { from, to, by: params.get("by") === "paid" ? "paid" : "expense" };
}

/** Approved and paid expenses in the dates, one row each, oldest first. */
export function exportRows(reports: ExpenseReport[], { from, to, by }: ExportParams): ExportRow[] {
  const inRange = (day: string) => day >= from && day <= to;
  const rows = reports.flatMap((report) =>
    (report.lines ?? [])
      .filter((line) => inRange(dayValue(by === "paid" ? report.paidOn : line.date)))
      .map((line): ExportRow => {
        const tax = taxFor(line.category);
        const approved = line.approvedAmount ?? 0;
        return {
          report: report.number ?? "",
          personId: idOf(report.claimant) ?? null,
          person: report.claimantName ?? "",
          purpose: report.purpose ?? "",
          training: (report.sessions ?? []).flatMap((session) => (typeof session === "object" ? (session.title ?? []) : [])).join("; "),
          date: dayValue(line.date),
          group: EXPENSE_CATEGORIES.find(({ value }) => value === line.category)?.group ?? "",
          category: categoryLabel(line.category),
          taxCategory: tax?.name ?? "",
          deductible: tax?.deductible ?? null,
          paidTo: lineName(line),
          description: line.description ?? "",
          people: line.people ?? "",
          amount: line.amount ?? null,
          currency: line.currency,
          rate: line.currency !== "USD" && line.amount && line.usdAmount ? Number((line.usdAmount / line.amount).toFixed(6)) : null,
          claimed: line.usdAmount ?? 0,
          approved,
          deductibleAmount: tax?.deductible == null ? null : toCents(approved * tax.deductible),
          paidWith: paidWithLabel(line.paidWith),
          toPayBack: line.paidWith === "companyCard" ? 0 : approved,
          status: statusLabel(report.status),
          approvedOn: dayValue(report.history?.findLast(({ action }) => action === "approve")?.at ?? report.submittedAt),
          paidOn: dayValue(report.paidOn),
          reference: report.paidReference ?? "",
        };
      }),
  );
  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.report.localeCompare(b.report));
}

export type TaxTotal = { name: string; approved: number; deductible: number | null };

/** Approved and deductible amounts by tax category; no deductible total where the accountant decides. */
export const taxTotals = (rows: ExportRow[]): TaxTotal[] =>
  [...Map.groupBy(rows, (row) => row.taxCategory)]
    .map(([name, own]) => ({
      name,
      approved: toCents(own.reduce((sum, row) => sum + row.approved, 0)),
      deductible: own.some((row) => row.deductibleAmount === null) ? null : toCents(own.reduce((sum, row) => sum + row.deductibleAmount!, 0)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
