import type { ExpensePolicy, ExpenseReport } from "../../payload-types";
import { type Comparison, overEstimate } from "./compare";
import { dayValue, dollars } from "./view";

export type Policy = Pick<ExpensePolicy, "receiptFrom" | "tripMargin" | "submitWithin" | "overEstimate">;
/** Something to explain when submitting; on one expense, or on the whole report. */
export type Warning = { line?: string; text: string };

type Line = NonNullable<ExpenseReport["lines"]>[number];
type OtherReport = Pick<ExpenseReport, "number" | "lines">;

const DAY_MS = 24 * 60 * 60 * 1000;
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;

/** The same shop, day, and amount; undefined while one is missing. */
const purchase = (line: Line) =>
  line.date && line.merchant?.trim() && line.amount ? [dayValue(line.date), line.merchant.trim().toLowerCase(), line.amount, line.currency].join("|") : undefined;

/** What the policy asks the claimant to explain (docs/briefs/EXPENSES.md section 5). */
export function reportWarnings(report: ExpenseReport, others: OtherReport[], comparison: Comparison | null, policy: Policy, now: Date): Warning[] {
  const lines = report.lines ?? [];
  // A report sent back for changes is not late because of the review.
  const submitted = (report.history?.find(({ action }) => action === "submit")?.at ?? now.toISOString()).slice(0, 10);
  const isLate = (from: string) => daysBetween(from, submitted) > policy.submitWithin;
  const isTrip = report.period === "trip";
  const [from, to] = isTrip ? [dayValue(report.tripFrom), dayValue(report.tripTo)] : ["", ""];

  const lineWarnings = (line: Line): string[] => {
    const date = dayValue(line.date);
    const same = purchase(line);
    const twice = same && lines.some((other) => other.id !== line.id && purchase(other) === same);
    const elsewhere = same && others.find((other) => other.lines?.some((otherLine) => purchase(otherLine) === same));
    return [
      date && from && to && (daysBetween(date, from) > policy.tripMargin || daysBetween(to, date) > policy.tripMargin) ? "The date is outside the trip." : "",
      date && !isTrip && isLate(date) ? `More than ${policy.submitWithin} days old when submitted.` : "",
      twice ? "Possible duplicate: another expense here has the same shop, date, and amount." : "",
      elsewhere ? `Possible duplicate: also on ${elsewhere.number}.` : "",
    ].filter(Boolean);
  };

  return [
    ...(to && isLate(to) ? [{ text: `Submitted more than ${policy.submitWithin} days after the trip ended.` }] : []),
    ...overEstimate(comparison, policy.overEstimate).map(({ label, estimated, claimed }) => ({
      text: `${label}: ${dollars(claimed)} claimed, more than ${policy.overEstimate}% above the estimate of ${dollars(estimated)}.`,
    })),
    ...lines.flatMap((line) => lineWarnings(line).map((text) => ({ line: line.id!, text }))),
  ];
}
