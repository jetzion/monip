import type { ExpenseReport, TrainingSession } from "../../payload-types";
import { type EstimateItem, readEstimate } from "../training/estimate";
import { readTravel } from "../training/travel";

type Line = NonNullable<ExpenseReport["lines"]>[number];
export type EstimatedSession = Pick<TrainingSession, "id" | "title" | "travel" | "estimate">;

/** Amounts in USD. `estimated` is null when no session planned this cost. */
export type CompareRow = { label: string; category: string | null; estimated: number | null; claimed: number; approved: number | null };
export type Comparison = {
  rows: CompareRow[];
  /** Trips whose cost was never estimated: the estimates shown are then incomplete. */
  missing: string[];
};

/** Each estimated cost and the expense category it is compared with. */
const COSTS: { item: EstimateItem; label: string; category: string }[] = [
  { item: "flight", label: "Flight", category: "airfare" },
  { item: "hotel", label: "Hotel", category: "lodging" },
  { item: "carRental", label: "Car rental", category: "carRental" },
  { item: "rideshare", label: "Taxi or rideshare", category: "taxi" },
];

const sum = (amounts: (number | null | undefined)[]) => amounts.reduce<number>((cents, amount) => cents + Math.round((amount ?? 0) * 100), 0) / 100;

/** What the trip was estimated to cost beside what is claimed, company card included; null without any estimate or trip. */
export function compareWithEstimate(lines: Line[], sessions: EstimatedSession[]): Comparison | null {
  const estimates = sessions.flatMap((session) => readEstimate(session.estimate)?.lines ?? []);
  const missing = sessions.filter((session) => readTravel(session.travel) && !readEstimate(session.estimate)).map(({ title }) => title ?? "Training session");
  if (!estimates.length && !missing.length) return null;

  // Every line gets its approved amount at the same moment.
  const isApproved = lines.some((line) => typeof line.approvedAmount === "number");
  const row = (label: string, category: string | null, planned: (number | null)[], own: Line[]): CompareRow => ({
    label,
    category,
    estimated: planned.length ? sum(planned) : null,
    claimed: sum(own.map((line) => line.usdAmount)),
    approved: isApproved ? sum(own.map((line) => line.approvedAmount)) : null,
  });

  const planned = COSTS.map(({ item, label, category }) =>
    row(label, category, estimates.filter((line) => line.item === item).map((line) => line.amount), lines.filter((line) => line.category === category)),
  );
  const other = row("Everything else", null, [], lines.filter((line) => !COSTS.some(({ category }) => category === line.category)));
  return { rows: [...planned, other].filter(({ estimated, claimed }) => estimated !== null || claimed > 0), missing };
}

/** Costs above their estimate by more than the policy's percentage; none while an estimate is missing, which would mislead. */
export const overEstimate = (comparison: Comparison | null, percent: number): CompareRow[] =>
  !comparison || comparison.missing.length
    ? []
    : comparison.rows.filter(({ estimated, claimed }) => estimated !== null && Math.round(claimed * 100) > Math.round(estimated * (100 + percent)));
