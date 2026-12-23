import type { Payload } from "payload";

import type { ExpenseReport } from "../../payload-types";
import { siteUrl } from "../site";
import { claimantEmail, toReviewEmail } from "./emails";
import { idOf } from "./hooks";
import type { ReportAction } from "./workflow";

/** Emails staff; a failure is logged without addresses, and never undoes the work the email is about. */
export async function emailStaff(payload: Payload, to: string[], email: { subject: string; text: string }): Promise<void> {
  if (!to.length) return;
  // Without Resend, Payload only logs emails; in production that is not delivery.
  if (process.env.NODE_ENV === "production" && !process.env.RESEND_API_KEY) {
    payload.logger.warn("RESEND_API_KEY is not set; an expense email was not sent.");
    return;
  }
  try {
    await payload.sendEmail({ to, ...email });
  } catch (error) {
    payload.logger.error({ err: error }, "An expense email failed.");
  }
}

/** Active accounts that can approve a report claimed by this role, except whoever submitted it. */
async function approvers(payload: Payload, claimantRole: string, actor: number): Promise<string[]> {
  const roles = claimantRole === "supervisor" ? ["admin"] : ["admin", "supervisor"];
  const { docs } = await payload.find({
    collection: "users",
    where: { and: [{ role: { in: roles } }, { active: { not_equals: false } }, { id: { not_equals: actor } }] },
    select: { email: true },
    pagination: false,
    depth: 0,
  });
  return docs.map(({ email }) => email);
}

/** Sends the email a step calls for (docs/briefs/EXPENSES.md section 9), after the step is saved. */
export async function notifyStep(payload: Payload, action: ReportAction, report: ExpenseReport, actor: number): Promise<void> {
  const claimantId = idOf(report.claimant);
  if (!claimantId) return;
  const [settings, claimant] = await Promise.all([
    payload.findGlobal({ slug: "expense-policy", depth: 0 }),
    payload.findByID({ collection: "users", id: claimantId, depth: 0, disableErrors: true }),
  ]);
  if (!claimant) return;

  if (action === "submit") {
    // Admins' reports are approved on submit: nobody has to review them.
    const isWanted = claimant.role === "supervisor" ? settings.emailSupervisorReports : settings.emailApprovers;
    if (report.status !== "submitted" || !isWanted) return;
    return emailStaff(payload, await approvers(payload, claimant.role, actor), toReviewEmail(report, siteUrl()));
  }
  // Nobody needs an email about what they just did themselves.
  if (!settings.emailClaimants || claimant.active === false || claimant.id === actor) return;
  const email = claimantEmail(action, report, report.history?.at(-1)?.comment ?? null, siteUrl());
  if (email) await emailStaff(payload, [claimant.email], email);
}
