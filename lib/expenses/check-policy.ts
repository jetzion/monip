import type { Payload, PayloadRequest } from "payload";

import type { ExpenseReport } from "../../payload-types";
import { compareWithEstimate, type Comparison } from "./compare";
import { idOf } from "./hooks";
import { type Policy, reportWarnings, type Warning } from "./policy";

type User = NonNullable<PayloadRequest["user"]>;
type Checks = {
  warnings: Warning[];
  comparison: Comparison | null;
  /** Other reports with some of the same training. */
  shared: string[];
};

const sessionIds = ({ sessions }: Pick<ExpenseReport, "sessions">) => (sessions ?? []).map((session) => idOf(session)!);

/** The limits in force; read without the claimant's access, which does not include the settings page. */
export const expensePolicy = (payload: Payload, req?: PayloadRequest): Promise<Policy> => payload.findGlobal({ slug: "expense-policy", depth: 0, req });

/** The claimant's other reports, as far as this person may know them: a supervisor is not told of a draft they cannot open. */
async function otherReports(report: ExpenseReport, user: User, payload: Payload, req?: PayloadRequest) {
  const claimant = idOf(report.claimant);
  if (!claimant) return [];
  const { docs } = await payload.find({
    collection: "expense-reports",
    where: { and: [{ claimant: { equals: claimant } }, { id: { not_equals: report.id } }, { status: { not_equals: "rejected" } }] },
    select: { number: true, lines: true, sessions: true },
    pagination: false,
    depth: 0,
    req,
    user,
    overrideAccess: false,
  });
  return docs;
}

/** The report's sessions with their estimates; whoever can open the report may see them. */
async function estimatedSessions(ids: number[], payload: Payload, req?: PayloadRequest) {
  if (!ids.length) return [];
  const { docs } = await payload.find({
    collection: "training-sessions",
    where: { id: { in: ids } },
    select: { title: true, travel: true, estimate: true },
    pagination: false,
    depth: 0,
    req,
  });
  return docs;
}

/** The report against the policy, the claimant's other reports, and its training's estimates. */
export async function checkReport(report: ExpenseReport, policy: Policy, user: User, payload: Payload, req?: PayloadRequest): Promise<Checks> {
  const ids = sessionIds(report);
  const others = await otherReports(report, user, payload, req);
  const comparison = compareWithEstimate(report.lines ?? [], await estimatedSessions(ids, payload, req));
  return {
    warnings: reportWarnings(report, others, comparison, policy, new Date()),
    comparison,
    shared: others.filter((other) => sessionIds(other).some((id) => ids.includes(id))).flatMap(({ number }) => number ?? []),
  };
}
