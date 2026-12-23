"use client";

import { useState } from "react";

import { EXPORT_BY, readExportParams } from "@/lib/expenses/export";

/** Approved and paid expenses between two days, as an Excel file. */
export function ExpenseExport({ today, api }: { today: string; api: string }) {
  const [form, setForm] = useState({ from: `${today.slice(0, 4)}-01-01`, to: today, by: "expense" });
  const query = new URLSearchParams(form);
  const checked = readExportParams(query);
  const day = (key: "from" | "to", label: string) => (
    <div className="training-form__field">
      <label htmlFor={`export-${key}`}>{label}</label>
      <input id={`export-${key}`} type="date" className="training-form__time" value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} />
    </div>
  );
  return (
    <details className="expense-fold expense-export">
      <summary>Export to Excel</summary>
      <p>Approved and paid expenses, one per row, with their tax categories. Only reports you can open are included.</p>
      <div className="training-calendar__filters" role="group" aria-label="Export to Excel">
        {day("from", "First day")}
        {day("to", "Last day")}
        <div className="training-form__field">
          <label htmlFor="export-by">Dates are</label>
          <select id="export-by" className="training-form__time" value={form.by} onChange={(event) => setForm({ ...form, by: event.target.value })}>
            {EXPORT_BY.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {"error" in checked ? (
        <p role="alert" className="training-form__error">
          {checked.error}
        </p>
      ) : (
        <a className="btn btn--style-secondary btn--size-medium btn--no-margin" href={`${api}/expense-reports/export?${query}`} download>
          Download Excel
        </a>
      )}
    </details>
  );
}
