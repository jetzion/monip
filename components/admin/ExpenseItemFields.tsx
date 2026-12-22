"use client";

import { Button } from "@payloadcms/ui";

import { itemsTotal, type ItemForm } from "@/lib/expenses/view";

type Props = { items: ItemForm[]; amount: string; currency: string; onChange: (items: ItemForm[]) => void };

/** The receipt's lines: what was bought and for how much. A difference from the amount is pointed out, not refused. */
export function ExpenseItemFields({ items, amount, currency, onChange }: Props) {
  const change = (index: number, changes: Partial<ItemForm>) => onChange(items.map((item, other) => (other === index ? { ...item, ...changes } : item)));
  const total = itemsTotal(items);
  const differs = total !== null && amount !== "" && total !== Number(amount);

  return (
    <fieldset className="expense-form__items expense-form__wide">
      <legend>Items (optional)</legend>
      {items.map((item, index) => (
        <div key={index} className="expense-form__item">
          <input
            type="text"
            aria-label={`Item ${index + 1}`}
            className="training-form__time"
            maxLength={200}
            value={item.description}
            onChange={(event) => change(index, { description: event.target.value })}
          />
          <input
            type="number"
            step="0.01"
            aria-label={`Item ${index + 1} amount in ${currency}`}
            className="training-form__time"
            value={item.amount}
            onChange={(event) => change(index, { amount: event.target.value })}
          />
          <Button
            type="button"
            buttonStyle="secondary"
            size="small"
            margin={false}
            aria-label={`Remove item ${index + 1}`}
            onClick={() => onChange(items.filter((_, other) => other !== index))}
          >
            Remove
          </Button>
        </div>
      ))}
      {differs && (
        <p className="training-form__warning">
          The items add up to {currency} {total.toFixed(2)}, not {Number(amount).toFixed(2)}.
        </p>
      )}
      <Button type="button" buttonStyle="secondary" size="small" margin={false} onClick={() => onChange([...items, { description: "", amount: "" }])}>
        Add item
      </Button>
    </fieldset>
  );
}
