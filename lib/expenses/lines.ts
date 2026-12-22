import type { Endpoint, PayloadRequest } from "payload";

import { claimsExpenses } from "../../access/roles";
import type { ExpenseReport } from "../../payload-types";
import { receiptIds, refusal } from "./hooks";
import { lockUntilSaved } from "./lock";
import { inTransaction } from "./transaction";
import { putLine } from "./view";

type Lines = NonNullable<ExpenseReport["lines"]>;

/**
 * Changes a report's expenses as they are saved now, as the signed-in person. Changes from
 * a phone and a computer take turns, so neither undoes the other. Receipts no longer on
 * any expense are deleted.
 */
export const changeLines = (req: PayloadRequest, id: number, change: (lines: Lines) => Lines) =>
  inTransaction(req, async () => {
    await lockUntilSaved(`report-${id}`, req);
    const access = { collection: "expense-reports", id, depth: 0, req, user: req.user, overrideAccess: false } as const;
    const before = (await req.payload.findByID(access)).lines ?? [];
    const report = await req.payload.update({ ...access, data: { lines: change(before) } });
    const kept = new Set(receiptIds(report.lines));
    const dropped = receiptIds(before).filter((receipt) => !kept.has(receipt));
    if (dropped.length) await req.payload.delete({ collection: "receipts", where: { id: { in: dropped } }, req });
    return report;
  });

const lineEndpoint = (action: string, change: (body: Record<string, unknown>) => (lines: Lines) => Lines): Endpoint => ({
  path: `/:id/${action}`,
  method: "post",
  handler: async (req) => {
    if (!claimsExpenses(req)) throw refusal("You are not allowed to do this.", 403);
    const body = (await req.json?.().catch(() => null)) as Record<string, unknown> | null;
    if (!body) throw refusal("Nothing was sent.", 400);
    const { updatedAt } = await changeLines(req, Number(req.routeParams?.id), change(body));
    return Response.json({ updatedAt });
  },
});

/** POST /api/expense-reports/:id/put-line { line } and /remove-line { id }. */
export const lineEndpoints: Endpoint[] = [
  lineEndpoint("put-line", ({ line }) => {
    if (!line || typeof line !== "object" || Array.isArray(line)) throw refusal("Send the expense.", 400);
    return (lines) => putLine(lines, line as Lines[number]);
  }),
  lineEndpoint("remove-line", ({ id }) => (lines) => lines.filter((line) => line.id !== id)),
];
