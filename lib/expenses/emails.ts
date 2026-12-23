import type { ExpenseReport } from "../../payload-types";
import { dayLabel, dollars } from "./view";
import type { ReportAction } from "./workflow";

type Email = { subject: string; text: string };
type Report = Pick<ExpenseReport, "id" | "number" | "claimantName" | "claimedTotal" | "approvedTotal" | "reimbursableTotal" | "paidOn" | "paidMethod" | "paidReference">;

const REPORTS = "/admin/collections/expense-reports";
const reportLink = (id: number, site: string) => `${site}${REPORTS}/${id}`;
const email = (subject: string, lines: (string | null | false | undefined)[]): Email => ({
  subject,
  text: [...lines.filter((line) => typeof line === "string"), "", "MONIP Group"].join("\n"),
});

/** To those who can approve it. Emails name the report and its total, never its expenses or receipts. */
export const toReviewEmail = (report: Report, site: string) =>
  email(`Expense report ${report.number} to review`, [
    `${report.claimantName} submitted expense report ${report.number} for ${dollars(report.claimedTotal)}.`,
    "",
    `Review it: ${reportLink(report.id, site)}`,
  ]);

/** To the claimant, about a decision or payment; null for steps that need no email. */
export function claimantEmail(action: ReportAction, report: Report, comment: string | null, site: string): Email | null {
  const name = `expense report ${report.number}`;
  const link = ["", `Open it: ${reportLink(report.id, site)}`];
  const said = comment ? ["", `Comment: ${comment}`] : [];
  if (action === "return") return email(`Changes needed: ${name}`, [`Your ${name} was returned for changes. Correct it and submit it again.`, ...said, ...link]);
  if (action === "approve") {
    return email(`Approved: ${name}`, [`Your ${name} was approved for ${dollars(report.approvedTotal)}.`, `To pay back to you: ${dollars(report.reimbursableTotal)}.`, ...said, ...link]);
  }
  if (action === "reject") return email(`Rejected: ${name}`, [`Your ${name} was rejected.`, ...said, ...link]);
  if (action === "pay") {
    const how = [dayLabel(report.paidOn), report.paidMethod, report.paidReference].filter(Boolean).join(", ");
    return email(`Paid: ${name}`, [`Your ${name} was marked as paid: ${dollars(report.reimbursableTotal)}.`, how && `Payment: ${how}`, ...said, ...link]);
  }
  return null;
}

/** To the trainer whose trip has no expense report yet. */
export const reminderEmail = (title: string, ended: string, daysLeft: number, site: string) =>
  email("Reminder: expenses for your training trip", [
    `Your trip for "${title}" ended on ${dayLabel(ended)}, and there is no expense report for it yet.`,
    "",
    `If you have expenses to claim, submit them within the next ${daysLeft} days. If you have none, ignore this email.`,
    "",
    `Start a report: ${site}${REPORTS}/create`,
  ]);
