"use client";

import { Button } from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { deleteReceipt, messageOf, saveLine, uploadReceipt } from "@/lib/expenses/client";
import { CURRENCIES, PAID_WITH } from "@/lib/expenses/options";
import { categoryGroups, type LineForm } from "@/lib/expenses/view";
import { needsReceipt } from "@/lib/expenses/workflow";

type Props = { reportId: number; initial: LineForm; onDone: (saved: boolean) => void };

/** One expense with its receipts, saved on its own. It may be incomplete until the report is submitted. */
export function ExpenseLineForm({ reportId, initial, onDone }: Props) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const [form, setForm] = useState(initial);
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (changes: Partial<LineForm>) => setForm((current) => ({ ...current, ...changes }));

  useEffect(() => {
    heading.current?.focus();
  }, []);

  const isUsd = form.currency === "USD";
  const usdAmount = Number(isUsd ? form.amount : form.usdAmount);
  const wantsReceipt = needsReceipt({ category: (form.category || null) as never, usdAmount });
  const hasReceipt = form.receipts.length + files.length > 0;

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const line = { ...form, receipts: [...form.receipts] };
    const waiting = [...files];
    try {
      while (waiting.length) {
        line.receipts.push(await uploadReceipt(waiting[0]));
        waiting.shift();
      }
      await saveLine(reportId, line);
      const kept = new Set(line.receipts.map((receipt) => receipt.id));
      await Promise.all(initial.receipts.filter((receipt) => !kept.has(receipt.id)).map((receipt) => deleteReceipt(receipt.id)));
      router.refresh();
      onDone(true);
    } catch (failure) {
      // Receipts already uploaded are kept, so trying again does not send them twice.
      setForm(line);
      setFiles(waiting);
      setError(messageOf(failure));
      setSaving(false);
    }
  }

  return (
    <form className="training-form expense-form expense-form--editing" onSubmit={(event) => void save(event)} aria-labelledby="expense-line-title">
      <h3 id="expense-line-title" ref={heading} tabIndex={-1}>
        {initial.id ? "Edit expense" : "Add an expense"}
      </h3>
      <div className="training-form__fields">
        <div className="training-form__field">
          <label htmlFor="line-date">Date</label>
          <input id="line-date" type="date" className="training-form__time" value={form.date} onChange={(event) => set({ date: event.target.value })} />
        </div>
        <div className="training-form__field">
          <label htmlFor="line-category">Category</label>
          <select id="line-category" className="training-form__time" value={form.category} onChange={(event) => set({ category: event.target.value })}>
            <option value="">Choose a category</option>
            {categoryGroups().map(([group, categories]) => (
              <optgroup key={group} label={group}>
                {categories.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="training-form__field">
          <label htmlFor="line-merchant">Paid to</label>
          <input
            id="line-merchant"
            type="text"
            className="training-form__time"
            maxLength={200}
            placeholder="For example Hilton Miami"
            value={form.merchant}
            onChange={(event) => set({ merchant: event.target.value })}
          />
        </div>
        <div className="training-form__field">
          <label htmlFor="line-amount">Amount</label>
          <div className="expense-form__amount">
            <input
              id="line-amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              className="training-form__time"
              value={form.amount}
              onChange={(event) => set({ amount: event.target.value })}
            />
            <select aria-label="Currency" className="training-form__time" value={form.currency} onChange={(event) => set({ currency: event.target.value, usdAmount: "" })}>
              {CURRENCIES.map((currency) => (
                <option key={currency}>{currency}</option>
              ))}
            </select>
          </div>
        </div>
        {!isUsd && (
          <div className="training-form__field">
            <label htmlFor="line-usd">Amount in USD</label>
            <input
              id="line-usd"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              className="training-form__time"
              aria-describedby="line-usd-hint"
              value={form.usdAmount}
              onChange={(event) => set({ usdAmount: event.target.value })}
            />
            <span id="line-usd-hint" className="expense-form__hint">
              From your card statement. You can add it later.
            </span>
          </div>
        )}
        <div className="training-form__field">
          <label htmlFor="line-paid-with">Paid with</label>
          <select id="line-paid-with" className="training-form__time" value={form.paidWith} onChange={(event) => set({ paidWith: event.target.value })}>
            {PAID_WITH.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {form.paidWith === "companyCard" && <span className="expense-form__hint">Recorded, but not paid back to you.</span>}
        </div>
        <div className="training-form__field expense-form__wide">
          <label htmlFor="line-description">Description {form.category === "miscellaneous" ? "(required)" : "(optional)"}</label>
          <input
            id="line-description"
            type="text"
            className="training-form__time"
            maxLength={500}
            value={form.description}
            onChange={(event) => set({ description: event.target.value })}
          />
        </div>
        <div className="training-form__field expense-form__wide">
          <label htmlFor="line-receipts">Receipts</label>
          <input
            id="line-receipts"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,application/pdf"
            aria-describedby="line-receipts-hint"
            onChange={(event) => {
              const added = [...(event.target.files ?? [])];
              setFiles((current) => [...current, ...added]);
              event.target.value = "";
            }}
          />
          <span id="line-receipts-hint" className="expense-form__hint">
            Photos or PDFs, up to 10.{" "}
            {wantsReceipt && !hasReceipt && "This expense needs a receipt, or the reason there is none."}
          </span>
          {hasReceipt && (
            <ul className="expense-form__files" aria-label="Receipts on this expense">
              {form.receipts.map((receipt) => (
                <li key={receipt.id}>
                  <a href={receipt.url} target="_blank" rel="noreferrer">
                    {receipt.name}
                  </a>
                  <button
                    type="button"
                    aria-label={`Remove ${receipt.name}`}
                    onClick={() => set({ receipts: form.receipts.filter((other) => other.id !== receipt.id) })}
                  >
                    Remove
                  </button>
                </li>
              ))}
              {files.map((file, index) => (
                <li key={`${file.name}-${index}`}>
                  <span>{file.name}</span>
                  <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles(files.filter((other) => other !== file))}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {!hasReceipt && (wantsReceipt || form.missingReceiptReason) && (
          <div className="training-form__field expense-form__wide">
            <label htmlFor="line-no-receipt">Why is there no receipt?</label>
            <input
              id="line-no-receipt"
              type="text"
              className="training-form__time"
              maxLength={500}
              value={form.missingReceiptReason}
              onChange={(event) => set({ missingReceiptReason: event.target.value })}
            />
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="training-form__error">
          {error}
        </p>
      )}
      <div className="training-form__submit">
        <Button type="submit" buttonStyle="primary" disabled={saving}>
          {saving ? "Saving…" : "Save expense"}
        </Button>
        <Button type="button" buttonStyle="secondary" disabled={saving} onClick={() => onDone(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
