import { DefaultTemplate } from "@payloadcms/next/templates";
import { Button, Gutter } from "@payloadcms/ui";
import Link from "next/link";
import type { AdminViewServerProps } from "payload";

import { claimsExpenses } from "@/access/roles";
import { EXPORT_BY, type ExportParams, readExportParams } from "@/lib/expenses/export";
import { loadExportRows } from "@/lib/expenses/export-data";
import { summarize, type SummaryRow, type Totals } from "@/lib/expenses/summary";
import { dollars } from "@/lib/expenses/view";

function Stats({ totals }: { totals: Totals }) {
  const stats = [
    ["Approved", dollars(totals.approved)],
    ["Paid personally", dollars(totals.toPayBack)],
    ["Company card", dollars(totals.companyCard)],
    ["Expenses", totals.expenses],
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

function SummaryTable({ title, column, rows }: { title: string; column: string; rows: SummaryRow[] }) {
  const id = `expense-summary-${column.toLowerCase()}`;
  return (
    <section className="expense-summary__section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <table className="expense-table" aria-labelledby={id}>
        <thead>
          <tr>
            <th scope="col">{column}</th>
            {["Expenses", "Claimed", "Approved", "Company card", "Paid personally"].map((label) => (
              <th key={label} scope="col" className="is-number">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td>{row.label}</td>
              <td data-label="Expenses" className="is-number">
                {row.expenses}
              </td>
              <td data-label="Claimed" className="is-number">
                {dollars(row.claimed)}
              </td>
              <td data-label="Approved" className="is-number">
                {dollars(row.approved)}
              </td>
              <td data-label="Company card" className="is-number">
                {dollars(row.companyCard)}
              </td>
              <td data-label="Paid personally" className="is-number">
                {dollars(row.toPayBack)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Filters({ values }: { values: ExportParams }) {
  const day = (name: "from" | "to", label: string) => (
    <div className="training-form__field">
      <label htmlFor={`summary-${name}`}>{label}</label>
      <input id={`summary-${name}`} name={name} type="date" required className="training-form__time" defaultValue={values[name]} />
    </div>
  );
  return (
    <form method="get" className="training-calendar__filters" aria-label="Dates">
      {day("from", "First day")}
      {day("to", "Last day")}
      <div className="training-form__field">
        <label htmlFor="summary-by">Dates are</label>
        <select id="summary-by" name="by" className="training-form__time" defaultValue={values.by}>
          {EXPORT_BY.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <Button type="submit" buttonStyle="primary" margin={false}>
          Show
        </Button>
      </div>
    </form>
  );
}

/** Expense summary at /admin/expense-summary: approved and paid expenses by person, category, and month. */
export async function ExpenseSummaryView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult;
  const { payload, user } = req;
  const template = { i18n: req.i18n, locale, params, payload, permissions, searchParams, user: user ?? undefined, visibleEntities };

  if (user?.collection !== "users" || !claimsExpenses(req)) {
    return (
      <DefaultTemplate {...template}>
        <Gutter>
          <h1>Expense summary</h1>
          <p>Your account does not include expenses.</p>
        </Gutter>
      </DefaultTemplate>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const value = (key: string, fallback: string) => (typeof searchParams?.[key] === "string" ? searchParams[key] : fallback);
  const values: ExportParams = { from: value("from", `${today.slice(0, 4)}-01-01`), to: value("to", today), by: value("by", "") === "paid" ? "paid" : "expense" };
  const query = new URLSearchParams(values);
  const checked = readExportParams(query);
  const summary = "error" in checked ? null : summarize(await loadExportRows(req, checked), checked.by);
  const seesOthers = user.role === "admin" || user.role === "supervisor";
  const { admin, api } = payload.config.routes;

  return (
    <DefaultTemplate {...template}>
      <Gutter className="expense-page expense-summary">
        <p className="expense-page__back">
          <Link href={`${admin}/collections/expense-reports`}>Back to Expenses</Link>
        </p>
        <div className="training-schedule__header">
          <h1>Expense summary</h1>
          <p>Approved and paid expenses in US dollars{seesOthers ? ", from the reports you can open." : ", from your own reports."}</p>
        </div>
        <Filters values={values} />
        {"error" in checked && (
          <p role="alert" className="training-form__error">
            {checked.error}
          </p>
        )}
        {summary && !summary.totals.expenses && <p className="training-report__empty">No approved or paid expenses in these dates. Try an earlier first day.</p>}
        {summary && summary.totals.expenses > 0 && (
          <>
            <Stats totals={summary.totals} />
            {seesOthers && <SummaryTable title="By person" column="Person" rows={summary.people} />}
            <SummaryTable title="By category" column="Category" rows={summary.categories} />
            <SummaryTable title="By month" column="Month" rows={summary.months} />
            <a className="btn btn--style-secondary btn--size-medium btn--no-margin" href={`${api}/expense-reports/export?${query}`} download>
              Download these expenses as Excel
            </a>
          </>
        )}
      </Gutter>
    </DefaultTemplate>
  );
}
