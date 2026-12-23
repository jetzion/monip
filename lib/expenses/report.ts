type Line = {
  amount?: number | null;
  currency?: string | null;
  usdAmount?: number | null;
  approvedAmount?: number | null;
  paidWith?: string | null;
};

/** A USD line's USD amount is its amount; other currencies use the one from the card statement. */
export const withUsdAmount = <T extends Line>(line: T): T & Line =>
  (line.currency ?? "USD") === "USD" ? { ...line, usdAmount: line.amount ?? null } : line;

const sumUsd = (lines: Line[]) => lines.reduce((cents, line) => cents + Math.round((line.usdAmount ?? 0) * 100), 0) / 100;

/** Report totals in USD; company-card lines are recorded but not paid back. */
export const reportTotals = (lines: Line[]) => ({
  claimedTotal: sumUsd(lines),
  reimbursableTotal: sumUsd(lines.filter((line) => line.paidWith !== "companyCard")),
});

/** Once approved, the approved amounts are what is paid back. */
export function approvedTotals(lines: Line[]) {
  const { claimedTotal, reimbursableTotal } = reportTotals(lines.map((line) => ({ ...line, usdAmount: line.approvedAmount })));
  return { approvedTotal: claimedTotal, reimbursableTotal };
}

/** The number after the year's latest one: EXP-2027-0001, EXP-2027-0002, ... */
export function nextReportNumber(year: number, latest: string | null | undefined): string {
  const last = latest ? Number(latest.split("-")[2]) : 0;
  return `EXP-${year}-${String(last + 1).padStart(4, "0")}`;
}

const isWholeCents = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

/** An item's amount may be 0 (free) or negative (a discount). */
export const itemAmountError = (value: number | null | undefined): string | true =>
  value === null || value === undefined || isWholeCents(value) ? true : "Enter an amount with at most 2 decimals.";

/** Amounts are above 0, in whole cents. */
export function amountError(value: number | null | undefined): string | true {
  if (value === null || value === undefined) return true;
  return value > 0 && isWholeCents(value) ? true : "Enter an amount above 0, with at most 2 decimals.";
}

export const nightsError = (value: number | null | undefined): string | true =>
  value === null || value === undefined || (Number.isInteger(value) && value >= 1 && value <= 365) ? true : "Enter a whole number of nights, from 1 to 365.";

export const monthError = (value: string | null | undefined): string | true =>
  !value || /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? true : "Use the format 2027-01.";

export const tripError = (from: string | null | undefined, to: string | null | undefined): string | true =>
  from && to && Date.parse(to) < Date.parse(from) ? "The trip cannot end before it starts." : true;
