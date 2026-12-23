"use client";

import { Button } from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { deleteReceipt, messageOf, readReceipt, saveLine, uploadReceipt } from "@/lib/expenses/client";
import { CURRENCIES, PAID_WITH, RECEIPT_TYPES } from "@/lib/expenses/options";
import { isRated, needsPeople, type Rates, type Trip } from "@/lib/expenses/rates";
import { categoryGroups, lineFromReading, type LineForm } from "@/lib/expenses/view";
import { needsReceipt } from "@/lib/expenses/workflow";

import { ExpenseCategoryFields } from "./ExpenseCategoryFields";
import { ExpenseItemFields } from "./ExpenseItemFields";

type Props = { reportId: number; /** In USD, from the policy. */ receiptFrom: number; trip: Trip; rates: Rates; initial: LineForm; onDone: (saved: boolean) => void };

/** One expense with its receipts, saved on its own. It may be incomplete until the report is submitted. */
export function ExpenseLineForm({ reportId, receiptFrom, trip, rates, initial, onDone }: Props) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const [form, setForm] = useState(initial);
  /** What is being done with a receipt, such as "Reading receipt...". */
  const [working, setWorking] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (changes: Partial<LineForm>) => setForm((current) => ({ ...current, ...changes }));

  useEffect(() => {
    heading.current?.focus();
  }, []);

  const isUsd = form.currency === "USD";
  const usdAmount = Number(isUsd ? form.amount : form.usdAmount);
  const wantsReceipt = needsReceipt({ category: (form.category || null) as never, usdAmount }, receiptFrom);
  const isAllowance = isRated(form.category);
  const wantsPurpose = needsPeople(form.category) || form.category === "mileage";
  const descriptionLabel = wantsPurpose ? "Business purpose" : `Description ${form.category === "miscellaneous" ? "(required)" : "(optional)"}`;
  const hasReceipt = form.receipts.length > 0;

  /** Fills the form from a receipt already uploaded. */
  async function fillFrom(id: number) {
    setWorking("Reading the receipt…");
    const reading = await readReceipt(id);
    if (reading) setForm((current) => lineFromReading(reading, current));
    setNotice(reading ? "Filled in from the receipt. Check it before you save." : "The receipt could not be read. Fill in the details by hand.");
    setWorking("");
  }

  async function addFiles(files: File[]) {
    setError("");
    setNotice("");
    try {
      const added = [];
      for (const file of files) {
        setWorking("Uploading the receipt…");
        const receipt = await uploadReceipt(file);
        added.push(receipt);
        setForm((current) => ({ ...current, receipts: [...current.receipts, receipt] }));
      }
      // Details typed or read before are not replaced by a second receipt.
      if (added.length && !form.amount) await fillFrom(added[0].id);
    } catch (failure) {
      setError(messageOf(failure));
    }
    setWorking("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await saveLine(reportId, form);
      router.refresh();
      onDone(true);
    } catch (failure) {
      setError(messageOf(failure));
      setSaving(false);
    }
  }

  /** Receipts added here but not saved are not kept. */
  const cancel = () => {
    const saved = new Set(initial.receipts.map((receipt) => receipt.id));
    form.receipts.filter((receipt) => !saved.has(receipt.id)).forEach((receipt) => void deleteReceipt(receipt.id));
    onDone(false);
  };
  const busy = saving || Boolean(working);

  return (
    <form className="training-form expense-form expense-form--editing" onSubmit={(event) => void save(event)} aria-labelledby="expense-line-title">
      <h3 id="expense-line-title" ref={heading} tabIndex={-1}>
        {initial.id ? "Edit expense" : "Add an expense"}
      </h3>
      <div className="training-form__fields">
        {(!isAllowance || hasReceipt) && (
          <div className="training-form__field expense-form__wide">
            <label htmlFor="line-receipts">Receipts</label>
            <input
              id="line-receipts"
              type="file"
              multiple
              disabled={busy}
              accept={RECEIPT_TYPES}
              aria-describedby="line-receipts-hint"
              onChange={(event) => {
                const files = [...(event.target.files ?? [])];
                event.target.value = "";
                void addFiles(files);
              }}
            />
            <span id="line-receipts-hint" className="expense-form__hint">
              Photos or PDFs, up to 10. AI reads the first one and fills in the details.{" "}
              {wantsReceipt && !hasReceipt && "This expense needs a receipt, or the reason there is none."}
            </span>
            {hasReceipt && (
              <ul className="expense-form__files" aria-label="Receipts on this expense">
                {form.receipts.map((receipt) => (
                  <li key={receipt.id}>
                    <a href={receipt.url} target="_blank" rel="noreferrer">
                      {receipt.name}
                    </a>
                    <span>
                      <button type="button" disabled={busy} aria-label={`Fill in from this: ${receipt.name}`} onClick={() => void fillFrom(receipt.id)}>
                        Fill in from this
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Remove ${receipt.name}`}
                        onClick={() => set({ receipts: form.receipts.filter((other) => other.id !== receipt.id) })}
                      >
                        Remove
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p role="status" className="expense-form__notice">
              {working || notice}
            </p>
          </div>
        )}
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
        <ExpenseCategoryFields form={form} trip={trip} rates={rates} onChange={set} />
        {!isAllowance && (
          <>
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
          </>
        )}
        <div className="training-form__field expense-form__wide">
          <label htmlFor="line-description">{descriptionLabel}</label>
          <input
            id="line-description"
            type="text"
            className="training-form__time"
            maxLength={500}
            value={form.description}
            onChange={(event) => set({ description: event.target.value })}
          />
        </div>
        {!hasReceipt && !isAllowance && (wantsReceipt || form.missingReceiptReason) && (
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
        {!isAllowance && <ExpenseItemFields items={form.items} amount={form.amount} currency={form.currency} onChange={(items) => set({ items })} />}
      </div>
      {error && (
        <p role="alert" className="training-form__error">
          {error}
        </p>
      )}
      <div className="training-form__submit">
        <Button type="submit" buttonStyle="primary" disabled={busy}>
          {saving ? "Saving…" : "Save expense"}
        </Button>
        <Button type="button" buttonStyle="secondary" disabled={busy} onClick={cancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
