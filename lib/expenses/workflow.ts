import type { ExpenseReport } from "../../payload-types";
import type { Policy } from "./policy";
import { isRated, needsPeople, ratedAmount } from "./rates";
import { dayLabel, dayValue, lineName } from "./view";

export const REPORT_ACTIONS = ["submit", "withdraw", "approve", "return", "reject", "reopen", "pay"] as const;
export type ReportAction = (typeof REPORT_ACTIONS)[number];

type Status = ExpenseReport["status"];
type Person = { id: number; role?: string | null };
type Line = NonNullable<ExpenseReport["lines"]>[number];

/** The report as the rules see it; the claimant is null when their account was deleted. */
export type ReportState = { status: Status; claimant: Person | null };

const FROM: Record<ReportAction, Status[]> = {
  submit: ["draft", "returned"],
  withdraw: ["submitted"],
  approve: ["submitted"],
  return: ["submitted"],
  reject: ["submitted"],
  reopen: ["approved"],
  pay: ["approved"],
};

const TO: Record<ReportAction, Status> = {
  submit: "submitted",
  withdraw: "draft",
  approve: "approved",
  return: "returned",
  reject: "rejected",
  reopen: "submitted",
  pay: "paid",
};

/** Admins review everyone's reports but admins'; supervisors trainers' and employees'. Nobody reviews their own. */
export function canReview(user: Person, claimant: Person | null): boolean {
  if (claimant?.id === user.id || claimant?.role === "admin") return false;
  if (user.role === "admin") return true;
  return user.role === "supervisor" && (claimant?.role === "trainer" || claimant?.role === "employee");
}

/** Whether this person's role allows the action on this report, whatever its status. */
function mayAct(action: ReportAction, user: Person, claimant: Person | null): boolean {
  if (action === "submit") return user.role === "admin" || claimant?.id === user.id;
  if (action === "withdraw") return claimant?.id === user.id;
  if (action === "reopen" || action === "pay") return user.role === "admin";
  return canReview(user, claimant);
}

/** The status the action leads to, or why it is refused. */
export function nextStatus(action: ReportAction, { status, claimant }: ReportState, user: Person): { to: Status } | { error: string; code: 400 | 403 } {
  if (!mayAct(action, user, claimant)) return { error: `You cannot ${action} this report.`, code: 403 };
  if (!FROM[action].includes(status)) return { error: `A report that is ${status} cannot be changed this way. Reload the page to see its latest status.`, code: 400 };
  // Admins' reports need no approval, so a reopened one goes back to its claimant, not to a reviewer.
  if (claimant?.role === "admin" && action === "submit") return { to: "approved" };
  if (claimant?.role === "admin" && action === "reopen") return { to: "returned" };
  return { to: TO[action] };
}

const ALWAYS_RECEIPT = ["lodging", "airfare"];
const NO_RECEIPT = ["perDiem", "mileage"];

/** Whether this expense needs a receipt, or a reason there is none: from the policy's amount in USD, and always for lodging and airfare. */
export const needsReceipt = (line: Pick<Line, "category" | "usdAmount">, receiptFrom: number) =>
  !NO_RECEIPT.includes(line.category ?? "") && (ALWAYS_RECEIPT.includes(line.category ?? "") || (line.usdAmount ?? 0) >= receiptFrom);

/** What the amount still needs; mileage and meal allowances are worked out from the policy's rates. */
function amountProblem(line: Line, report: ExpenseReport, policy: Policy): string | false {
  if (!isRated(line.category)) return !line.amount && "amount";
  if (!line.date || (line.category === "mileage" ? !line.miles : !line.place)) return false;
  return ratedAmount(line, report, policy) === null && `rate for its ${line.category === "mileage" ? "date" : "place and date"} (an admin adds it under Expense policy)`;
}

function lineProblems(line: Line, report: ExpenseReport, policy: Policy): string[] {
  const { category } = line;
  const isAllowance = isRated(category);
  const missing = [
    !line.date && "date",
    !line.category && "category",
    !isAllowance && !line.merchant?.trim() && "merchant",
    (category === "perDiem" || category === "travelMeal") && !line.place && "place",
    category === "mileage" && !(line.routeFrom?.trim() && line.routeTo?.trim()) && "start and end",
    category === "mileage" && !line.miles && "miles",
    category === "lodging" && !line.nights && "number of nights",
    needsPeople(category) && !line.people?.trim() && "people present",
    amountProblem(line, report, policy),
    line.amount && !line.usdAmount && "amount in USD",
    category === "miscellaneous" && !line.description?.trim() && "description",
    (needsPeople(category) || category === "mileage") && !line.description?.trim() && "business purpose",
    needsReceipt(line, policy.receiptFrom) && !line.receipts?.length && !line.missingReceiptReason?.trim() && "receipt, or the reason there is none",
  ];
  return missing.filter((item) => typeof item === "string");
}

/** One meal allowance a day, and no travel meals beside it. */
function mealProblems(lines: Line[]): string[] {
  const dayOf = (line: Line) => dayValue(line.date);
  const allowances = lines.filter((line) => line.category === "perDiem" && line.date).map(dayOf);
  const twice = [...new Set(allowances.filter((day, index) => allowances.indexOf(day) !== index))];
  const both = [...new Set(lines.filter((line) => line.category === "travelMeal").map(dayOf))].filter((day) => allowances.includes(day));
  return [
    ...twice.map((day) => `${dayLabel(day)} has more than one daily meal allowance: keep one.`),
    ...both.map((day) => `${dayLabel(day)} has a daily meal allowance and meals while traveling: keep one or the other.`),
  ];
}

/** What is still missing before the report can be submitted; empty when it is complete. */
export function submitProblems(report: ExpenseReport, policy: Policy): string[] {
  const lines = report.lines ?? [];
  return [
    ...(report.purpose?.trim() ? [] : ["Add the purpose."]),
    ...(report.period === "trip" && !(report.tripFrom && report.tripTo) ? ["Add the trip's dates."] : []),
    ...(report.period === "month" && !report.month ? ["Add the month."] : []),
    ...(lines.length ? [] : ["Add at least one expense."]),
    ...lines.flatMap((line, index) => {
      const name = lineName(line) || `Expense ${index + 1}`;
      const missing = lineProblems(line, report, policy);
      if (missing.length) return [`${name}: add the ${missing.join(", ")}.`];
      const isOutdated = isRated(line.category) && ratedAmount(line, report, policy) !== line.amount;
      return isOutdated ? [`${name}: its rate has changed. Edit it and save it again.`] : [];
    }),
    ...mealProblems(lines),
  ];
}

/** Lines with their approved amounts: the claimed amount unless the reviewer reduced it. */
export function approveLines(lines: Line[], reduced: Record<string, unknown>): { lines: Line[]; isReduced: boolean } | { error: string } {
  const unknown = Object.keys(reduced).some((id) => !lines.some((line) => line.id === id));
  const approved = lines.map((line) => ({ ...line, approvedAmount: reduced[line.id!] ?? line.usdAmount ?? 0 }));
  const valid = approved.every(
    ({ approvedAmount: amount, usdAmount }) =>
      typeof amount === "number" && amount >= 0 && amount <= (usdAmount ?? 0) && Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6,
  );
  if (unknown || !valid) return { error: "An approved amount is from 0 up to the claimed amount, with at most 2 decimals." };
  return { lines: approved as Line[], isReduced: approved.some((line) => line.approvedAmount !== (line.usdAmount ?? 0)) };
}
