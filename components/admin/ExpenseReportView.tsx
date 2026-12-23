import { Gutter } from "@payloadcms/ui";
import Link from "next/link";
import type { DocumentViewServerProps, Payload } from "payload";

import { claimsExpenses } from "@/access/roles";
import { checkReport, expensePolicy } from "@/lib/expenses/check-policy";
import { EDITABLE_STATUSES, HISTORY_ACTIONS } from "@/lib/expenses/options";
import { lineFacts } from "@/lib/expenses/rates";
import { claimantSessions } from "@/lib/expenses/sessions";
import { categoryLabel, dayLabel, dayValue, dollars, lineForm, lineName, periodLabel, statusLabel } from "@/lib/expenses/view";
import type { Warning } from "@/lib/expenses/policy";
import { nextStatus, REPORT_ACTIONS } from "@/lib/expenses/workflow";
import type { ExpenseReport, User } from "@/payload-types";

import { ExpenseActions } from "./ExpenseActions";
import { ExpenseComparison } from "./ExpenseComparison";
import { ExpenseDetails } from "./ExpenseDetails";
import { ExpenseDetailsForm, type DetailsForm } from "./ExpenseDetailsForm";
import { ExpenseLines } from "./ExpenseLines";

const idOf = (value: number | { id: number }) => (typeof value === "object" ? value.id : value);

const detailsForm = (report?: ExpenseReport): DetailsForm => ({
  period: report?.period ?? "trip",
  tripFrom: dayValue(report?.tripFrom),
  tripTo: dayValue(report?.tripTo),
  month: report?.month ?? "",
  purpose: report?.purpose ?? "",
  notes: report?.notes ?? "",
  sessions: (report?.sessions ?? []).map(idOf),
});

/** For an admin: themself first, then everyone else who claims expenses. */
async function claimantsFor(payload: Payload, user: User) {
  if (user.role !== "admin") return [];
  const { docs } = await payload.find({
    collection: "users",
    where: { and: [{ role: { not_equals: "editor" } }, { active: { not_equals: false } }, { id: { not_equals: user.id } }] },
    select: { name: true, email: true },
    sort: "name",
    pagination: false,
    depth: 0,
    user,
    overrideAccess: false,
  });
  return [{ id: user.id, name: "Me" }, ...docs.map((person) => ({ id: person.id, name: person.name || person.email }))];
}

function Stats({ report }: { report: ExpenseReport }) {
  const stats = [
    ["Claimed", dollars(report.claimedTotal)],
    ...(typeof report.approvedTotal === "number" ? [["Approved", dollars(report.approvedTotal)]] : []),
    [report.status === "paid" ? "Paid back" : "To pay back", dollars(report.reimbursableTotal)],
  ];
  return (
    <dl className="training-report__stats">
      {stats.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** How many warnings there are, those about the whole report, and what the claimant said about them. */
function Warnings({ warnings, explanation }: { warnings: Warning[]; explanation?: string | null }) {
  if (!warnings.length) return null;
  const onReport = warnings.filter(({ line }) => !line);
  const onLines = warnings.length - onReport.length;
  return (
    <section className="expense-warnings" aria-labelledby="expense-warnings-title">
      <h2 id="expense-warnings-title">{warnings.length === 1 ? "1 warning" : `${warnings.length} warnings`}</h2>
      {onReport.map(({ text }) => (
        <p key={text}>{text}</p>
      ))}
      {onLines > 0 && <p>{onLines === 1 ? "1 is" : `${onLines} are`} shown with the expenses above.</p>}
      {explanation && (
        <p>
          <strong>Explanation:</strong> {explanation}
        </p>
      )}
    </section>
  );
}

function History({ report }: { report: ExpenseReport }) {
  if (!report.history?.length) return null;
  return (
    <section className="expense-history" aria-labelledby="expense-history-title">
      <h2 id="expense-history-title">History</h2>
      <ol>
        {report.history.map((event) => (
          <li key={event.id}>
            <strong>{HISTORY_ACTIONS.find((action) => action.value === event.action)?.label}</strong> by {event.byName}, {dayLabel(event.at)}
            {event.comment && <p>{event.comment}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A new report's details, or a report with its expenses, the buttons this person can use, and its history. */
export async function ExpenseReportView({ doc, initPageResult }: DocumentViewServerProps) {
  const { req } = initPageResult;
  const { payload } = req;
  // Payload checks who can open a report; starting one is checked here and again by the server on save.
  if (!claimsExpenses(req) || req.user?.collection !== "users") return null;
  const user = req.user;
  const reportsPath = `${payload.config.routes.admin}/collections/expense-reports`;

  if (!doc?.id) {
    const [sessions, claimants] = await Promise.all([claimantSessions(payload, user, [], new Date()), claimantsFor(payload, user)]);
    return (
      <Gutter className="expense-page">
        <div className="training-schedule__header">
          <h1>New expense report</h1>
          <p>Say what it is for, then add the expenses. You can fill in the rest later: it stays a draft until you submit it.</p>
        </div>
        <ExpenseDetailsForm initial={detailsForm()} sessions={sessions} claimants={claimants} reportsPath={reportsPath} />
      </Gutter>
    );
  }

  const report = await payload.findByID({ collection: "expense-reports", id: doc.id, depth: 1, user, overrideAccess: false });
  // Supervisors cannot read accounts: only the claimant's role and Trainer record are used here.
  const claimant = report.claimant ? await payload.findByID({ collection: "users", id: idOf(report.claimant), depth: 0, disableErrors: true }) : null;
  const isOwn = claimant?.id === user.id;
  const canEdit = EDITABLE_STATUSES.includes(report.status) && (isOwn || user.role === "admin");
  const canDelete = user.role === "admin" || (isOwn && report.status === "draft");
  const actions = REPORT_ACTIONS.filter((action) => "to" in nextStatus(action, { status: report.status, claimant }, user));
  const form = detailsForm(report);
  const sessions = canEdit && claimant ? await claimantSessions(payload, claimant, form.sessions, new Date()) : [];
  const policy = await expensePolicy(payload);
  const checks = await checkReport(report, policy, user, payload);
  // Of use until the report is decided on.
  const warnings = canEdit || report.status === "submitted" ? checks.warnings : [];
  const explanation = report.status === "submitted" ? report.history?.findLast(({ action }) => action === "submit")?.comment : null;
  const trip = { period: report.period, tripFrom: report.tripFrom, tripTo: report.tripTo };
  const rates = { mileageRates: policy.mileageRates, mealRates: policy.mealRates };
  const lines = (report.lines ?? []).map((line) => ({ ...lineForm(line), approvedAmount: line.approvedAmount ?? null, needsCheck: Boolean(line.needsCheck), facts: lineFacts(line, trip), warnings: warnings.filter((warning) => warning.line === line.id).map(({ text }) => text) }));
  const titles = (report.sessions ?? []).flatMap((session) => (typeof session === "object" ? [session.title ?? "Training session"] : []));

  return (
    <Gutter className="expense-page">
      <p className="expense-page__back">
        <Link href={reportsPath}>All expense reports</Link>
      </p>
      <div className="training-schedule__header expense-page__header">
        <div>
          <h1>
            {report.number} <span className={`status-pill status-pill--${report.status}`}>{statusLabel(report.status)}</span>
          </h1>
          <p>{report.claimantName}</p>
        </div>
        {report.status !== "draft" && (
          <a className="btn btn--style-secondary btn--size-medium btn--no-margin" href={`${payload.config.routes.api}/expense-reports/${report.id}/pdf`} download>
            Download PDF
          </a>
        )}
      </div>
      <Stats report={report} />
      <ExpenseDetails reportId={report.id} form={form} sessions={sessions} canEdit={canEdit} reportsPath={reportsPath}>
        <dl>
          <dt>Purpose</dt>
          <dd>{report.purpose || "No purpose yet"}</dd>
          <dt>{report.period === "trip" ? "Trip" : "Month"}</dt>
          <dd>{periodLabel(report)}</dd>
          {titles.length > 0 && (
            <>
              <dt>Training</dt>
              <dd>{titles.join("; ")}</dd>
            </>
          )}
          {report.notes && (
            <>
              <dt>Notes</dt>
              <dd className="expense-page__notes">{report.notes}</dd>
            </>
          )}
          {report.status === "paid" && (
            <>
              <dt>Paid</dt>
              <dd>{[dayLabel(report.paidOn), report.paidMethod, report.paidReference].filter(Boolean).join(", ")}</dd>
            </>
          )}
        </dl>
      </ExpenseDetails>
      <ExpenseLines reportId={report.id} version={report.updatedAt} lines={lines} canEdit={canEdit} receiptFrom={policy.receiptFrom} trip={trip} rates={rates} />
      {checks.comparison && <ExpenseComparison comparison={checks.comparison} shared={checks.shared} />}
      {canEdit && report.period === "trip" && !form.sessions.length && sessions.length > 0 && (
        <p className="expense-form__hint">To compare this trip with its estimated cost, choose its training sessions under Edit details.</p>
      )}
      <Warnings warnings={warnings} explanation={explanation} />
      <ExpenseActions
        key={report.status}
        reportId={report.id}
        version={report.updatedAt}
        actions={actions}
        canDelete={canDelete}
        hasWarnings={warnings.length > 0}
        status={report.status}
        lines={lines.map((line) => ({ id: line.id!, label: lineName(line) || categoryLabel(line.category), claimed: Number(line.usdAmount) }))}
        reimbursable={report.reimbursableTotal ?? 0}
        reportsPath={reportsPath}
      />
      <History report={report} />
    </Gutter>
  );
}
