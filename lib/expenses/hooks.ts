import { APIError, type CollectionAfterDeleteHook, type CollectionBeforeChangeHook, type PayloadRequest } from "payload";

import { isAdminUser } from "../../access/roles";
import type { ExpenseReport } from "../../payload-types";
import { ownTrainerId } from "../training/session-rules";
import { lockUntilSaved } from "./lock";
import { EDITABLE_STATUSES } from "./options";
import { isRated, withRatedAmount } from "./rates";
import { nextReportNumber, reportTotals, tripError, withUsdAmount } from "./report";

export const idOf = (value: unknown) =>
  (value && typeof value === "object" && "id" in value ? value.id : value) as number | null | undefined;

/** A public error with an explicit name (production bundling empties class names). */
export function refusal(message: string, status: number) {
  const error = new APIError(message, status, undefined, true);
  error.name = "APIError";
  return error;
}

export const receiptIds = (lines: ExpenseReport["lines"]) => [
  ...new Set((lines ?? []).flatMap((line) => (line.receipts ?? []).map((receipt) => idOf(receipt)!))),
];

async function newNumber(req: PayloadRequest) {
  await lockUntilSaved("numbers", req);
  const year = new Date().getUTCFullYear();
  const { docs } = await req.payload.find({
    collection: "expense-reports",
    where: { number: { like: `EXP-${year}-` } },
    sort: "-number",
    limit: 1,
    depth: 0,
    req,
  });
  return nextReportNumber(year, docs[0]?.number);
}

/** Refuses an edit when the report was submitted while the edit was being saved. */
async function checkStillOpen(id: number, req: PayloadRequest) {
  await lockUntilSaved(`report-${id}`, req);
  const { status } = await req.payload.findByID({ collection: "expense-reports", id, depth: 0, select: { status: true }, req });
  if (!EDITABLE_STATUSES.includes(status)) throw refusal("This report can no longer be changed. Reload the page.", 400);
}

/** A trip's sessions are the claimant's own (their account's Trainer record). */
async function checkSessions(sessions: number[], trainer: number | null, req: PayloadRequest) {
  if (!sessions.length) return;
  const { totalDocs } = await req.payload.count({
    collection: "training-sessions",
    where: { and: [{ id: { in: sessions } }, { trainer: { equals: trainer ?? 0 } }] },
    req,
  });
  if (totalDocs !== sessions.length) throw refusal("Only the claimant's own training sessions can be added.", 403);
}

/**
 * Receipts are the claimant's and on one report only. One that an admin uploaded for
 * the claimant becomes the claimant's, so they can open it.
 */
async function claimReceipts(ids: number[], claimant: number, reportId: number | undefined, req: PayloadRequest) {
  if (!ids.length) return;
  const { docs } = await req.payload.find({ collection: "receipts", where: { id: { in: ids } }, pagination: false, depth: 0, req });
  const uploadedForClaimant = docs.filter((receipt) => idOf(receipt.owner) !== claimant);
  const allowed = uploadedForClaimant.every((receipt) => isAdminUser(req) && idOf(receipt.owner) === req.user!.id);
  if (docs.length !== ids.length || !allowed) throw refusal("Only the claimant's own receipts can be added.", 403);

  const { totalDocs } = await req.payload.count({
    collection: "expense-reports",
    where: { and: [{ "lines.receipts": { in: ids } }, ...(reportId ? [{ id: { not_equals: reportId } }] : [])] },
    req,
  });
  if (totalDocs) throw refusal("A receipt is already on another expense report.", 400);

  for (const receipt of uploadedForClaimant) {
    await req.payload.update({ collection: "receipts", id: receipt.id, data: { owner: claimant }, depth: 0, req });
  }
}

/** Sets what claimants cannot: claimant, number, and totals; and checks sessions and receipts are theirs. */
export const prepareReport: CollectionBeforeChangeHook<ExpenseReport> = async ({ data, originalDoc, operation, req, context }) => {
  // Workflow steps (action-endpoint.ts) change no claimed details.
  if (context.expenseAction) return data;
  if (originalDoc?.id) await checkStillOpen(originalDoc.id, req);
  const report = { ...originalDoc, ...data };
  const trip = tripError(report.tripFrom, report.tripTo);
  if (trip !== true) throw refusal(trip, 400);

  const claimantId = idOf(report.claimant) ?? (operation === "create" ? req.user?.id : null);
  if (!claimantId) throw refusal("This report's claimant no longer has an account.", 400);
  const claimant = await req.payload.findByID({ collection: "users", id: claimantId, depth: 0, req });
  if (claimant.role === "editor") throw refusal("Editors do not claim expenses.", 400);

  await checkSessions([...new Set((report.sessions ?? []).map((session) => idOf(session)!))], ownTrainerId(claimant), req);
  await claimReceipts(receiptIds(report.lines), claimantId, originalDoc?.id, req);

  const claimed = report.lines ?? [];
  // Mileage and meal allowances come from the policy's rates, whatever amount was sent.
  const rates = claimed.some((line) => isRated(line.category)) ? await req.payload.findGlobal({ slug: "expense-policy", depth: 0, req }) : null;
  const lines = claimed.map((line) => withUsdAmount(rates ? withRatedAmount(line, report as ExpenseReport, rates) : line));
  return {
    ...data,
    claimant: claimantId,
    claimantName: claimant.name || claimant.email,
    number: originalDoc?.number ?? (await newNumber(req)),
    lines,
    ...reportTotals(lines),
  };
};

/** A deleted report's receipts go with it. */
export const deleteReceipts: CollectionAfterDeleteHook<ExpenseReport> = async ({ doc, req }) => {
  const ids = receiptIds(doc.lines);
  if (ids.length) await req.payload.delete({ collection: "receipts", where: { id: { in: ids } }, req });
};
