"use client";

import { Button } from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { deleteReceipt, messageOf, removeLine } from "@/lib/expenses/client";
import { amountLabel, categoryLabel, dayLabel, dollars, emptyLine, paidWithLabel, type LineForm } from "@/lib/expenses/view";

import { ExpenseLineForm } from "./ExpenseLineForm";

export type LineView = LineForm & { approvedAmount: number | null };
type Props = { reportId: number; lines: LineView[]; canEdit: boolean };

function Receipts({ line }: { line: LineView }) {
  if (!line.receipts.length) return line.missingReceiptReason ? <p>No receipt: {line.missingReceiptReason}</p> : null;
  return (
    <ul className="expense-line__receipts" aria-label="Receipts">
      {line.receipts.map((receipt) => (
        <li key={receipt.id}>
          <a href={receipt.url} target="_blank" rel="noreferrer" aria-label={`Open receipt ${receipt.name}`}>
            {receipt.isImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- private, behind sign-in: the image optimizer cannot read it
              <img src={receipt.url} alt="" loading="lazy" />
            ) : (
              <span>PDF</span>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** The report's expenses; each is added, changed, and removed on its own. */
export function ExpenseLines({ reportId, lines, canEdit }: Props) {
  const router = useRouter();
  /** The expense being edited: its id, "new", or none. */
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const done = (saved: boolean) => {
    setEditing(null);
    setMessage(saved ? "Expense saved." : "");
  };
  const open = (id: string) => {
    setMessage("");
    setError("");
    setEditing(id);
  };
  const remove = async (line: LineView) => {
    if (!window.confirm("Remove this expense and its receipts?")) return;
    setError("");
    try {
      await removeLine(reportId, line.id!);
      await Promise.all(line.receipts.map((receipt) => deleteReceipt(receipt.id)));
      setMessage("Expense removed.");
      router.refresh();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  return (
    <section className="expense-lines" aria-labelledby="expense-lines-title">
      <h2 id="expense-lines-title">Expenses</h2>
      {lines.length === 0 && editing !== "new" && <p className="training-report__empty">No expenses yet.</p>}
      <ul className="expense-lines__list">
        {lines.map((line) =>
          editing === line.id ? (
            <li key={line.id}>
              <ExpenseLineForm reportId={reportId} initial={line} onDone={done} />
            </li>
          ) : (
            <li key={line.id} className="expense-line">
              <div className="expense-line__text">
                <h3>{line.merchant || categoryLabel(line.category)}</h3>
                <p>{[dayLabel(line.date) || "No date yet", line.merchant && categoryLabel(line.category), paidWithLabel(line.paidWith)].filter(Boolean).join(", ")}</p>
                {line.description && <p>{line.description}</p>}
                <Receipts line={line} />
              </div>
              <div className="expense-line__amount">
                <strong>{amountLabel(line)}</strong>
                {line.approvedAmount !== null && line.approvedAmount !== Number(line.usdAmount) && <span>Approved: {dollars(line.approvedAmount)}</span>}
              </div>
              {canEdit && editing === null && (
                <div className="expense-line__buttons">
                  <Button buttonStyle="secondary" size="small" margin={false} aria-label={`Edit ${line.merchant || "expense"}`} onClick={() => open(line.id!)}>
                    Edit
                  </Button>
                  <Button buttonStyle="secondary" size="small" margin={false} aria-label={`Remove ${line.merchant || "expense"}`} onClick={() => void remove(line)}>
                    Remove
                  </Button>
                </div>
              )}
            </li>
          ),
        )}
      </ul>
      {error && (
        <p role="alert" className="training-form__error">
          {error}
        </p>
      )}
      <p role="status" className="training-form__saved">
        {message}
      </p>
      {editing === "new" && <ExpenseLineForm reportId={reportId} initial={emptyLine()} onDone={done} />}
      {canEdit && editing === null && (
        <Button buttonStyle="secondary" onClick={() => open("new")}>
          Add expense
        </Button>
      )}
    </section>
  );
}
