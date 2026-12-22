import type { Payload, PayloadRequest } from "payload";

import type { ExpenseReport } from "../../payload-types";
import { idOf } from "./hooks";
import { type Policy, reportWarnings, type Warning } from "./policy";

type User = NonNullable<PayloadRequest["user"]>;

/** The limits in force; read without the claimant's access, which does not include the settings page. */
export const expensePolicy = (payload: Payload, req?: PayloadRequest): Promise<Policy> => payload.findGlobal({ slug: "expense-policy", depth: 0, req });

/** The report's warnings, as this person may know them: a supervisor is not told of a draft they cannot open. */
export async function warningsFor(report: ExpenseReport, policy: Policy, user: User, payload: Payload, req?: PayloadRequest): Promise<Warning[]> {
  const claimant = idOf(report.claimant);
  const { docs } = claimant
    ? await payload.find({
        collection: "expense-reports",
        where: { and: [{ claimant: { equals: claimant } }, { id: { not_equals: report.id } }, { status: { not_equals: "rejected" } }] },
        select: { number: true, lines: true },
        pagination: false,
        depth: 0,
        req,
        user,
        overrideAccess: false,
      })
    : { docs: [] };
  return reportWarnings(report, docs, policy, new Date());
}
