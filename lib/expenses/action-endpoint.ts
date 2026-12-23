import { after } from "next/server";
import type { Endpoint, PayloadRequest } from "payload";

import { claimsExpenses } from "../../access/roles";
import type { ExpenseReport } from "../../payload-types";
import { checkReport, expensePolicy } from "./check-policy";
import { idOf, receiptIds, refusal } from "./hooks";
import { lockUntilSaved } from "./lock";
import { notifyStep } from "./notify";
import { approvedTotals, reportTotals } from "./report";
import { inTransaction } from "./transaction";
import { approveLines, nextStatus, REPORT_ACTIONS, submitProblems, type ReportAction } from "./workflow";

type Body = { comment?: unknown; amounts?: unknown; paidOn?: unknown; method?: unknown; reference?: unknown };
type Event = NonNullable<ExpenseReport["history"]>[number];

const MAX_TEXT = 1000;
const NEEDS_COMMENT: ReportAction[] = ["return", "reject", "reopen"];

function text(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  if (value.length > MAX_TEXT) throw refusal(`Keep this to ${MAX_TEXT} characters or fewer.`, 400);
  return value.trim();
}

/** The claimant's id and current role; null when their account was deleted. */
async function claimantOf(report: ExpenseReport, req: PayloadRequest) {
  const id = idOf(report.claimant);
  return id ? req.payload.findByID({ collection: "users", id, depth: 0, req }) : null;
}

/** The fields an approval sets. */
function approval(report: ExpenseReport, amounts: unknown, comment: string | null) {
  const result = approveLines(report.lines ?? [], (amounts ?? {}) as Record<string, unknown>);
  if ("error" in result) throw refusal(result.error, 400);
  if (result.isReduced && !comment) throw refusal("Say why an amount was reduced.", 400);
  return { lines: result.lines, ...approvedTotals(result.lines) };
}

/** Refuses to submit what is incomplete, or has a warning nobody explained. */
async function checkSubmit(report: ExpenseReport, comment: string | null, req: PayloadRequest) {
  const policy = await expensePolicy(req.payload, req);
  const problems = submitProblems(report, policy);
  if (problems.length) throw refusal(problems.join(" "), 400);
  const { warnings } = await checkReport(report, policy, req.user!, req.payload, req);
  if (warnings.length && !comment) throw refusal("Explain the warnings on this report, then submit it.", 400);
}

/** The fields each action sets, besides the status and history. */
function changes(action: ReportAction, report: ExpenseReport, to: string, body: Body, comment: string | null): Partial<ExpenseReport> {
  if (action === "submit") {
    return { submittedAt: new Date().toISOString(), ...(to === "approved" ? approval(report, {}, null) : {}) };
  }
  if (action === "approve") return approval(report, body.amounts, comment);
  if (action === "reopen") {
    const lines = (report.lines ?? []).map((line) => ({ ...line, approvedAmount: null }));
    return { lines, approvedTotal: null, ...reportTotals(lines) };
  }
  if (action === "pay") {
    const paidOn = text(body.paidOn);
    if (!paidOn || Number.isNaN(Date.parse(paidOn))) throw refusal("Add the date it was paid.", 400);
    return { paidOn: new Date(paidOn).toISOString(), paidMethod: text(body.method), paidReference: text(body.reference) };
  }
  return {};
}

/** Moves the report on, and its receipts with it. */
async function act(action: ReportAction, id: number, req: PayloadRequest) {
  const user = req.user!;
  await lockUntilSaved(`report-${id}`, req);
  // Read as the signed-in person: a report they cannot see is not found.
  const report = await req.payload.findByID({ collection: "expense-reports", id, depth: 0, req, overrideAccess: false });
  const claimant = await claimantOf(report, req);
  const body = ((await req.json?.().catch(() => null)) ?? {}) as Body;
  const comment = text(body.comment);

  const next = nextStatus(action, { status: report.status, claimant }, user);
  if ("error" in next) throw refusal(next.error, next.code);
  if (NEEDS_COMMENT.includes(action) && !comment) throw refusal("Add a comment saying why.", 400);

  if (action === "submit") await checkSubmit(report, comment, req);

  const event = (name: Event["action"], note: string | null): Event => ({
    action: name,
    at: new Date().toISOString(),
    by: user.id,
    byName: user.name || user.email,
    comment: note,
  });
  const events = [event(action, comment)];
  if (action === "submit" && next.to === "approved") events.push(event("approve", "No approval needed (Admin)"));

  const data = { ...changes(action, report, next.to, body, comment), status: next.to, history: [...(report.history ?? []), ...events] };
  const doc = await req.payload.update({ collection: "expense-reports", id, data, depth: 0, req, context: { expenseAction: action } });
  const receipts = receiptIds(report.lines);
  if (receipts.length) {
    await req.payload.update({ collection: "receipts", where: { id: { in: receipts } }, data: { reportStatus: next.to }, depth: 0, req });
  }
  return doc;
}

/**
 * POST /api/expense-reports/:id/submit (and withdraw, approve, ...) moves a report
 * through its workflow (docs/briefs/EXPENSES.md section 4): the only way its status
 * changes. One transaction, so a report and its receipts never disagree.
 */
export const reportActionEndpoints: Endpoint[] = REPORT_ACTIONS.map((action) => ({
  path: `/:id/${action}`,
  method: "post",
  handler: async (req) => {
    if (!claimsExpenses(req)) throw refusal("You are not allowed to do this.", 403);
    const doc = await inTransaction(req, () => act(action, Number(req.routeParams?.id), req));
    // Once saved, and without making the person wait for the email.
    after(() => notifyStep(req.payload, action, doc, req.user!.id));
    return Response.json({ doc });
  },
}));
