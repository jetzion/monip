import { Button, Gutter } from "@payloadcms/ui";
import Link from "next/link";
import type { ListViewServerProps, Payload } from "payload";

import { listWhere, pageHref, readListParams } from "@/lib/expenses/list";
import { dayLabel, dollars, periodLabel, statusLabel } from "@/lib/expenses/view";
import type { User } from "@/payload-types";

import { ExpenseExport } from "./ExpenseExport";
import { ExpenseFilters } from "./ExpenseFilters";

const PER_PAGE = 25;

/** Everyone with a report this person can see, by name. */
async function claimantOptions(payload: Payload, user: User) {
  const { docs } = await payload.find({
    collection: "expense-reports",
    select: { claimant: true, claimantName: true },
    sort: "claimantName",
    pagination: false,
    depth: 0,
    user,
    overrideAccess: false,
  });
  const names = new Map(docs.flatMap((report) => (report.claimant ? [[String(report.claimant), report.claimantName ?? ""]] : [])));
  return [...names].map(([value, label]) => ({ value, label }));
}

/** Expenses: the reports this person can see, newest first, with filters and New report. */
export async function ExpenseListView({ payload, user, searchParams }: ListViewServerProps) {
  if (user?.collection !== "users") return null;
  const params = readListParams(searchParams);
  const seesOthers = user.role === "admin" || user.role === "supervisor";
  const reportsPath = `${payload.config.routes.admin}/collections/expense-reports`;
  const [reports, claimants] = await Promise.all([
    payload.find({
      collection: "expense-reports",
      where: listWhere(params),
      sort: "-createdAt",
      limit: PER_PAGE,
      page: params.page,
      depth: 0,
      user,
      overrideAccess: false,
    }),
    seesOthers ? claimantOptions(payload, user) : [],
  ]);
  const isFiltered = pageHref(params, 1) !== "?";

  return (
    <Gutter className="expense-page">
      <div className="training-schedule__header expense-page__header">
        <div>
          <h1>Expenses</h1>
          <p>{seesOthers ? "Your expense reports, and those you review." : "Your expense reports for trips and monthly costs."}</p>
        </div>
        <div className="expense-page__links">
          <Button el="link" url={`${payload.config.routes.admin}/expense-summary`} buttonStyle="secondary" margin={false}>
            Summary
          </Button>
          <Button el="link" url={`${reportsPath}/create`} buttonStyle="primary" margin={false}>
            New report
          </Button>
        </div>
      </div>
      <ExpenseExport today={new Date().toISOString().slice(0, 10)} api={payload.config.routes.api} />
      <ExpenseFilters params={params} claimants={claimants} />
      {reports.docs.length === 0 ? (
        <p className="training-report__empty">{isFiltered ? "No reports match these filters. Try another status or other dates." : "No expense reports yet. Start one with New report."}</p>
      ) : (
        <table className="expense-table">
          <thead>
            <tr>
              <th scope="col">Report</th>
              {seesOthers && <th scope="col">Person</th>}
              <th scope="col">Purpose</th>
              <th scope="col">Period</th>
              <th scope="col">Status</th>
              <th scope="col">Submitted</th>
              <th scope="col" className="is-number">
                Claimed
              </th>
              <th scope="col" className="is-number">
                Approved
              </th>
            </tr>
          </thead>
          <tbody>
            {reports.docs.map((report) => (
              <tr key={report.id}>
                <td>
                  <Link href={`${reportsPath}/${report.id}`}>{report.number}</Link>
                </td>
                {seesOthers && <td data-label="Person">{report.claimantName}</td>}
                <td data-label="Purpose">{report.purpose || "No purpose yet"}</td>
                <td data-label="Period">{periodLabel(report)}</td>
                <td data-label="Status">
                  <span className={`status-pill status-pill--${report.status}`}>{statusLabel(report.status)}</span>
                </td>
                <td data-label="Submitted">{dayLabel(report.submittedAt) || "Not yet"}</td>
                <td data-label="Claimed" className="is-number">
                  {dollars(report.claimedTotal)}
                </td>
                <td data-label="Approved" className="is-number">
                  {typeof report.approvedTotal === "number" ? dollars(report.approvedTotal) : "Not yet"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {reports.totalPages > 1 && (
        <nav className="expense-page__pages" aria-label="Pages">
          {reports.hasPrevPage && <Link href={reportsPath + pageHref(params, params.page - 1)}>Newer</Link>}
          <span>
            Page {params.page} of {reports.totalPages}
          </span>
          {reports.hasNextPage && <Link href={reportsPath + pageHref(params, params.page + 1)}>Older</Link>}
        </nav>
      )}
    </Gutter>
  );
}
