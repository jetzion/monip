import type { ExpensePolicy, ExpenseReport } from "../../payload-types";
import { type Comparison, overEstimate } from "./compare";
import { mealAllowance } from "./rates";
import { dayLabel, dayValue, dollars, lineName } from "./view";

export type Policy = Pick<ExpensePolicy, "receiptFrom" | "tripMargin" | "submitWithin" | "overEstimate" | "overHotelRate" | "mileageRates" | "mealRates">;
/** The usual hotel price per night where the report's training is. */
export type HotelRate = { port: string; perNight: number };
/** Something to explain when submitting; on one expense, or on the whole report. */
export type Warning = { line?: string; text: string };

type Line = NonNullable<ExpenseReport["lines"]>[number];
type OtherReport = Pick<ExpenseReport, "number" | "lines">;

const DAY_MS = 24 * 60 * 60 * 1000;
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;

/** Days whose travel meals come to more than the federal rate for the place; days without a rate are left out. */
function mealsOverRate(report: ExpenseReport, policy: Policy): Warning[] {
  const meals = (report.lines ?? []).filter((line) => line.category === "travelMeal" && line.date);
  return [...Map.groupBy(meals, (line) => dayValue(line.date))].flatMap(([day, own]) => {
    const allowed = own.map((line) => mealAllowance(line, report, policy));
    if (allowed.includes(null)) return [];
    const limit = Math.max(...allowed.map(Number));
    const spent = own.reduce((cents, line) => cents + Math.round((line.usdAmount ?? 0) * 100), 0) / 100;
    return spent > limit ? [{ text: `Meals while traveling on ${dayLabel(day)}: ${dollars(spent)}, above the federal rate of ${dollars(limit)} for that day.` }] : [];
  });
}

/** The same shop, day, and amount (or the same day's meal allowance); undefined while one is missing. */
const purchase = (line: Line) => {
  if (line.category === "perDiem") return line.date ? `perDiem|${dayValue(line.date)}` : undefined;
  const paidTo = lineName(line).toLowerCase();
  return line.date && paidTo && line.amount ? [dayValue(line.date), paidTo, line.amount, line.currency].join("|") : undefined;
};

/** What the policy asks the claimant to explain (docs/briefs/EXPENSES.md section 5). */
export function reportWarnings(report: ExpenseReport, others: OtherReport[], comparison: Comparison | null, policy: Policy, now: Date, hotel: HotelRate | null = null): Warning[] {
  const lines = report.lines ?? [];
  // A report sent back for changes is not late because of the review.
  const submitted = (report.history?.find(({ action }) => action === "submit")?.at ?? now.toISOString()).slice(0, 10);
  const isLate = (from: string) => daysBetween(from, submitted) > policy.submitWithin;
  const isTrip = report.period === "trip";
  const [from, to] = isTrip ? [dayValue(report.tripFrom), dayValue(report.tripTo)] : ["", ""];

  const lineWarnings = (line: Line): string[] => {
    const date = dayValue(line.date);
    const same = purchase(line);
    // Two allowances for a day are refused on submit instead (workflow.ts).
    const twice = same && line.category !== "perDiem" && lines.some((other) => other.id !== line.id && purchase(other) === same);
    const elsewhere = same && others.find((other) => other.lines?.some((otherLine) => purchase(otherLine) === same));
    const perNight = line.category === "lodging" && line.nights && line.usdAmount ? line.usdAmount / line.nights : 0;
    return [
      hotel && perNight > hotel.perNight * (1 + policy.overHotelRate / 100)
        ? `${dollars(perNight)} a night, more than ${policy.overHotelRate}% above the usual ${dollars(hotel.perNight)} in ${hotel.port}.`
        : "",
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
    ...mealsOverRate(report, policy),
    ...lines.flatMap((line) => lineWarnings(line).map((text) => ({ line: line.id!, text }))),
  ];
}
