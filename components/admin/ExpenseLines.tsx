"use client";

import { Button } from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { messageOf, removeLine } from "@/lib/expenses/client";
import { isRated, type Rates, type Trip } from "@/lib/expenses/rates";
import { amountLabel, categoryLabel, dayLabel, dollars, emptyLine, lineName, paidWithLabel, type LineForm } from "@/lib/expenses/view";

import { ExpenseLineForm } from "./ExpenseLineForm";
import { ExpenseReceiptTools } from "./ExpenseReceiptTools";

export type LineView = LineForm & { approvedAmount: number | null; needsCheck: boolean; facts: string[]; warnings: string[] };
type Props = { reportId: number; version: string; lines: LineView[]; canEdit: boolean; receiptFrom: number; trip: Trip; rates: Rates };

const counted = (count: number, one: string) => (count === 1 ? `1 ${one}` : `${count} ${one}s`);

function Receipts({ line }: { line: LineView }) {
  if (!line.receipts.length) return null;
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

/** What was bought: the receipt's lines. */
function Items({ line }: { line: LineView }) {
  if (!line.items.length) return null;
  return (
    <table className="expense-items" aria-label={`Items: ${line.merchant || "expense"}`}>
      <thead>
        <tr>
          <th scope="col">Item</th>
          <th scope="col">{line.currency}</th>
        </tr>
      </thead>
      <tbody>
        {line.items.map((item, index) => (
          <tr key={index}>
            <td>{item.description}</td>
            <td>{item.amount && Number(item.amount).toFixed(2)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The expense's receipts and items, which fold away. */
function LineDetails({ line }: { line: LineView }) {
  const parts = [line.receipts.length && counted(line.receipts.length, "receipt"), line.items.length && counted(line.items.length, "item")].filter(Boolean);
  if (!parts.length) return null;
  return (
    <details className="expense-fold" open>
      <summary>{parts.join(", ")}</summary>
      <Items line={line} />
      <Receipts line={line} />
    </details>
  );
}

/** The report's expenses; each is added, changed, and removed on its own. */
export function ExpenseLines({ reportId, version, lines, canEdit, receiptFrom, trip, rates }: Props) {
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
      setMessage("Expense removed.");
      router.refresh();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  return (
    <section className="expense-lines" aria-labelledby="expense-lines-title">
      <details className="expense-fold" open>
        <summary>
          <h2 id="expense-lines-title">Expenses</h2>
          {lines.length > 0 && <span>{counted(lines.length, "expense")}</span>}
        </summary>
        {lines.length === 0 && editing !== "new" && <p className="training-report__empty">No expenses yet. Add the first one, with its receipt.</p>}
        <ul className="expense-lines__list">
          {lines.map((line) =>
            editing === line.id ? (
              <li key={line.id}>
                <ExpenseLineForm reportId={reportId} receiptFrom={receiptFrom} trip={trip} rates={rates} initial={line} onDone={done} />
              </li>
            ) : (
              <li key={line.id} className="expense-line">
                <div className="expense-line__text">
                  <h3>
                    {lineName(line) || categoryLabel(line.category)}{" "}
                    {line.needsCheck && <span className="status-pill status-pill--returned">Read by AI, not checked</span>}
                  </h3>
                  <p>{[dayLabel(line.date) || "No date yet", lineName(line) && categoryLabel(line.category), !isRated(line.category) && paidWithLabel(line.paidWith), ...line.facts].filter(Boolean).join(", ")}</p>
                  {line.warnings.map((warning) => (
                    <p key={warning} className="training-form__warning">
                      {warning}
                    </p>
                  ))}
                  {line.description && <p>{line.description}</p>}
                  {!line.receipts.length && line.missingReceiptReason && <p>No receipt: {line.missingReceiptReason}</p>}
                  <LineDetails line={line} />
                </div>
                <div className="expense-line__amount">
                  <strong>{amountLabel(line)}</strong>
                  {line.approvedAmount !== null && line.approvedAmount !== Number(line.usdAmount) && <span>Approved: {dollars(line.approvedAmount)}</span>}
                </div>
                {canEdit && editing === null && (
                  <div className="expense-line__buttons">
                    <Button buttonStyle="secondary" size="small" margin={false} aria-label={`Edit ${lineName(line) || "expense"}`} onClick={() => open(line.id!)}>
                      Edit
                    </Button>
                    <Button buttonStyle="secondary" size="small" margin={false} aria-label={`Remove ${lineName(line) || "expense"}`} onClick={() => void remove(line)}>
                      Remove
                    </Button>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      </details>
      {error && (
        <p role="alert" className="training-form__error">
          {error}
        </p>
      )}
      <p role="status" className="training-form__saved">
        {message}
      </p>
      {editing === "new" && <ExpenseLineForm reportId={reportId} receiptFrom={receiptFrom} trip={trip} rates={rates} initial={emptyLine()} onDone={done} />}
      {canEdit && editing === null && (
        <ExpenseReceiptTools reportId={reportId} version={version}>
          <Button buttonStyle="secondary" margin={false} onClick={() => open("new")}>
            Add expense
          </Button>
        </ExpenseReceiptTools>
      )}
    </section>
  );
}
