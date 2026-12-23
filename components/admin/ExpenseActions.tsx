"use client";

import { Button } from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { actOnReport, deleteReport, messageOf, reportVersion } from "@/lib/expenses/client";
import { dollars, statusLabel } from "@/lib/expenses/view";
import type { ReportAction } from "@/lib/expenses/workflow";

type Props = {
  reportId: number;
  /** When the report shown was last saved. */
  version: string;
  /** The actions this person can take now (lib/expenses/workflow.ts). */
  actions: ReportAction[];
  canDelete: boolean;
  /** Warnings must be explained to submit. */
  hasWarnings: boolean;
  status: string;
  /** The expenses, for approving less than claimed. */
  lines: { id: string; label: string; claimed: number }[];
  reimbursable: number;
  reportsPath: string;
};

const CONFIRM: Partial<Record<ReportAction, string>> = {
  reject: "Reject this report? This is final: it cannot be changed or submitted again.",
  pay: "Mark this report as paid? This is final.",
};

const today = () => new Date().toLocaleDateString("en-CA");

/** The buttons that move a report on: submit or withdraw, review, reopen, and payment. */
export function ExpenseActions({ reportId, version, actions, canDelete, hasWarnings, status, lines, reimbursable, reportsPath }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  /** Shown until the report changes: what it asks for may be done by then. */
  const [error, setError] = useState({ text: "", version });
  const [comment, setComment] = useState("");
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [payment, setPayment] = useState({ paidOn: today(), method: "", reference: "" });
  const can = (action: ReportAction) => actions.includes(action);

  async function run(work: () => Promise<unknown>, after: () => void) {
    setBusy(true);
    setError({ text: "", version });
    try {
      await work();
      setComment("");
      after();
    } catch (failure) {
      // The page may still be catching up with a save made just before this.
      setError({ text: messageOf(failure), version: await reportVersion(reportId).catch(() => version) });
      // The report may have changed, or have a new warning.
      router.refresh();
    }
    setBusy(false);
  }

  const act = (action: ReportAction, data: object = {}) => {
    if (CONFIRM[action] && !window.confirm(CONFIRM[action])) return;
    void run(() => actOnReport(reportId, action, data), () => router.refresh());
  };
  const remove = () => {
    const what = status === "draft" ? "this report" : `this ${statusLabel(status).toLowerCase()} report, its history,`;
    if (!window.confirm(`Delete ${what} and its receipts for good? This cannot be undone.`)) return;
    void run(() => deleteReport(reportId), () => router.push(reportsPath));
  };
  const reduced = () =>
    Object.fromEntries(Object.entries(amounts).flatMap(([id, amount]) => (amount.trim() ? [[id, Number(amount)]] : [])));

  const button = (action: ReportAction, label: string, style: "primary" | "secondary", data?: () => object) => (
    <Button buttonStyle={style} margin={false} disabled={busy} onClick={() => act(action, data?.())}>
      {label}
    </Button>
  );
  const commentField = (label: string) => (
    <div className="training-form__field expense-form__wide">
      <label htmlFor="expense-comment">{label}</label>
      <textarea id="expense-comment" className="training-form__time" rows={2} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} />
    </div>
  );

  if (!actions.length && !canDelete) return null;
  return (
    <div className="expense-actions">
      {can("approve") && (
        <section className="training-form expense-form" aria-labelledby="expense-review-title">
          <h2 id="expense-review-title">Review</h2>
          <div className="training-form__fields">
            {commentField("Comment (needed to return, reject, or reduce an amount)")}
            <details className="expense-form__wide">
              <summary>Approve less than claimed</summary>
              <div className="training-form__fields">
                {lines.map((line) => (
                  <div className="training-form__field" key={line.id}>
                    <label htmlFor={`approve-${line.id}`}>{line.label}</label>
                    <input
                      id={`approve-${line.id}`}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max={line.claimed}
                      step="0.01"
                      placeholder={line.claimed.toFixed(2)}
                      className="training-form__time"
                      value={amounts[line.id] ?? ""}
                      onChange={(event) => setAmounts({ ...amounts, [line.id]: event.target.value })}
                    />
                  </div>
                ))}
              </div>
            </details>
          </div>
          <div className="training-form__submit">
            {button("approve", "Approve", "primary", () => ({ comment, amounts: reduced() }))}
            {button("return", "Return for changes", "secondary", () => ({ comment }))}
            {button("reject", "Reject", "secondary", () => ({ comment }))}
          </div>
        </section>
      )}
      {can("pay") && (
        <section className="training-form expense-form" aria-labelledby="expense-pay-title">
          <h2 id="expense-pay-title">Payment</h2>
          <p>To pay back: {dollars(reimbursable)}</p>
          <div className="training-form__fields">
            <div className="training-form__field">
              <label htmlFor="expense-paid-on">Paid on</label>
              <input id="expense-paid-on" type="date" className="training-form__time" value={payment.paidOn} onChange={(event) => setPayment({ ...payment, paidOn: event.target.value })} />
            </div>
            <div className="training-form__field">
              <label htmlFor="expense-paid-method">Paid by</label>
              <input
                id="expense-paid-method"
                type="text"
                className="training-form__time"
                placeholder="For example Payroll"
                value={payment.method}
                onChange={(event) => setPayment({ ...payment, method: event.target.value })}
              />
            </div>
            <div className="training-form__field">
              <label htmlFor="expense-paid-reference">Reference</label>
              <input id="expense-paid-reference" type="text" className="training-form__time" value={payment.reference} onChange={(event) => setPayment({ ...payment, reference: event.target.value })} />
            </div>
          </div>
          <div className="training-form__submit">{button("pay", "Mark as paid", "primary", () => payment)}</div>
          {can("reopen") && (
            <details>
              <summary>Reopen this report</summary>
              <div className="training-form__fields">{commentField("Why is it reopened?")}</div>
              <div className="training-form__submit">{button("reopen", "Reopen", "secondary", () => ({ comment }))}</div>
            </details>
          )}
        </section>
      )}
      {can("submit") && hasWarnings && <div className="training-form__fields">{commentField("Explain the warnings")}</div>}
      {error.text && error.version === version && (
        <p role="alert" className="training-form__error">
          {error.text}
        </p>
      )}
      <div className="training-form__submit">
        {can("submit") && button("submit", "Submit report", "primary", () => ({ comment }))}
        {can("withdraw") && button("withdraw", "Withdraw", "secondary")}
        {canDelete && (
          <Button buttonStyle="secondary" margin={false} disabled={busy} onClick={remove}>
            Delete report
          </Button>
        )}
      </div>
    </div>
  );
}
