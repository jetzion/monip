import type { ExpensePolicy, ExpenseReport } from "../../payload-types";

type Line = NonNullable<ExpenseReport["lines"]>[number];
/** The dated rate tables of the Expense policy. */
export type Rates = Pick<ExpensePolicy, "mileageRates" | "mealRates">;
export type Trip = Pick<ExpenseReport, "period" | "tripFrom" | "tripTo">;
/** What an amount is worked out from; a saved line or the form's. */
export type RatedLine = Partial<Pick<Line, "date" | "category" | "miles" | "place" | "partialDay">>;

/** For travel meals somewhere without a rate: they are then not compared with one. */
export const OTHER_PLACE = "Somewhere else";
/** US federal rule for the first and last day of travel. */
const PARTIAL_DAY = 0.75;

/** Categories whose amount is worked out from a rate, never typed. */
export const isRated = (category: string | null | undefined) => category === "mileage" || category === "perDiem";
/** Categories that need who was there and why (IRS rules). */
export const needsPeople = (category: string | null | undefined) => ["businessMeal", "teamMeal", "clientEntertainment"].includes(category ?? "");

const dayOf = (iso: string | null | undefined) => iso?.slice(0, 10) ?? "";
export const toCents = (amount: number) => Math.round(Number((amount * 100).toFixed(4))) / 100;

/** The rate in force on a day: the latest one that had started. */
const inForce = <T extends { from: string }>(rows: T[], day: string): T | undefined =>
  rows.filter((row) => day && dayOf(row.from) <= day).sort((a, b) => dayOf(b.from).localeCompare(dayOf(a.from)))[0];

export const mileageRate = (rates: Rates, date: string | null | undefined) => inForce(rates.mileageRates ?? [], dayOf(date))?.rate ?? null;

/** The first and last day of a trip; on a monthly report, as the claimant ticked. */
export function isPartialDay(line: RatedLine, trip: Trip): boolean {
  if (trip.period !== "trip") return Boolean(line.partialDay);
  const day = dayOf(line.date);
  return Boolean(day) && [dayOf(trip.tripFrom), dayOf(trip.tripTo)].includes(day);
}

/** The day's federal meal rate for the line's place, in USD; null when there is none. */
export function mealAllowance(line: RatedLine, trip: Trip, rates: Rates): number | null {
  const daily = inForce((rates.mealRates ?? []).filter(({ place }) => place === line.place), dayOf(line.date))?.daily;
  return daily ? toCents(daily * (isPartialDay(line, trip) ? PARTIAL_DAY : 1)) : null;
}

/** What a mileage or meal allowance line comes to, in USD; null while something is missing. */
export function ratedAmount(line: RatedLine, trip: Trip, rates: Rates): number | null {
  if (line.category === "perDiem") return mealAllowance(line, trip, rates);
  const rate = mileageRate(rates, line.date);
  return line.category === "mileage" && line.miles && rate ? toCents(line.miles * rate) : null;
}

/** The line with its worked-out amount; other lines as they are. Nothing was paid with a card. */
export const withRatedAmount = <T extends RatedLine>(line: T, trip: Trip, rates: Rates): T =>
  isRated(line.category) ? { ...line, amount: ratedAmount(line, trip, rates), currency: "USD", paidWith: "personalCash" } : line;

/** The details shown with a saved expense. */
export function lineFacts(line: Partial<Line>, trip: Trip): string[] {
  const { category } = line;
  return [
    category === "mileage" && line.miles ? `${line.miles} miles` : "",
    category === "lodging" && line.nights ? (line.nights === 1 ? "1 night" : `${line.nights} nights`) : "",
    category === "travelMeal" && line.place ? line.place : "",
    category === "perDiem" && isPartialDay(line, trip) ? "First or last day of travel (75%)" : "",
    needsPeople(category) && line.people ? `With ${line.people}` : "",
  ].filter(Boolean);
}

/** Places to choose from, in the policy's order. */
export const mealPlaces = (rates: Rates) => [...new Set((rates.mealRates ?? []).map(({ place }) => place))];
