import type { ExpenseReport } from "../../payload-types";
import type { ReceiptReading } from "../receipts/reading";
import { isRated, needsPeople } from "./rates";
import { EXPENSE_CATEGORIES, PAID_WITH, REPORT_STATUSES } from "./options";

type Line = NonNullable<ExpenseReport["lines"]>[number];

export type ReceiptView = { id: number; url: string; name: string; isImage: boolean };

export type ItemForm = { description: string; amount: string };

/** An expense as the form edits it: amounts and dates as typed. */
export type LineForm = {
  id?: string;
  date: string;
  category: string;
  merchant: string;
  description: string;
  amount: string;
  currency: string;
  usdAmount: string;
  paidWith: string;
  missingReceiptReason: string;
  people: string;
  place: string;
  partialDay: boolean;
  routeFrom: string;
  routeTo: string;
  miles: string;
  nights: string;
  receipts: ReceiptView[];
  items: ItemForm[];
};

export const emptyLine = (date = ""): LineForm => ({
  date,
  category: "",
  merchant: "",
  description: "",
  amount: "",
  currency: "USD",
  usdAmount: "",
  paidWith: "personalCard",
  missingReceiptReason: "",
  people: "",
  place: "",
  partialDay: false,
  routeFrom: "",
  routeTo: "",
  miles: "",
  nights: "",
  receipts: [],
  items: [],
});

/** "2027-01-05" from a stored date, for a date input. */
export const dayValue = (iso: string | null | undefined) => iso?.slice(0, 10) ?? "";

/** The line as the form edits it; receipts must be populated (depth 1). */
export const lineForm = (line: Line): LineForm => ({
  id: line.id ?? undefined,
  date: dayValue(line.date),
  category: line.category ?? "",
  merchant: line.merchant ?? "",
  description: line.description ?? "",
  amount: line.amount?.toString() ?? "",
  currency: line.currency,
  usdAmount: line.usdAmount?.toString() ?? "",
  paidWith: line.paidWith,
  missingReceiptReason: line.missingReceiptReason ?? "",
  people: line.people ?? "",
  place: line.place ?? "",
  partialDay: Boolean(line.partialDay),
  routeFrom: line.routeFrom ?? "",
  routeTo: line.routeTo ?? "",
  miles: line.miles?.toString() ?? "",
  nights: line.nights?.toString() ?? "",
  receipts: (line.receipts ?? []).flatMap((receipt) =>
    typeof receipt === "object"
      ? [{ id: receipt.id, url: receipt.url ?? "", name: receipt.filename ?? "Receipt", isImage: receipt.mimeType !== "application/pdf" }]
      : [],
  ),
  items: (line.items ?? []).map((item) => ({ description: item.description ?? "", amount: item.amount?.toString() ?? "" })),
});

const orNull = (value: string) => value.trim() || null;
const numberOrNull = (value: string) => (value.trim() ? Number(value) : null);

/** The details this category uses; what was typed for another category is cleared. */
const categoryDetails = ({ category, ...form }: LineForm) => ({
  people: needsPeople(category) ? orNull(form.people) : null,
  place: category === "perDiem" || category === "travelMeal" ? orNull(form.place) : null,
  partialDay: (category === "perDiem" || category === "travelMeal") && form.partialDay,
  routeFrom: category === "mileage" ? orNull(form.routeFrom) : null,
  routeTo: category === "mileage" ? orNull(form.routeTo) : null,
  miles: category === "mileage" ? numberOrNull(form.miles) : null,
  nights: category === "lodging" ? numberOrNull(form.nights) : null,
  // Nobody was paid, and the server works out the amount.
  ...(isRated(category) ? { merchant: null, amount: null, currency: "USD", usdAmount: null, missingReceiptReason: null, items: [] } : {}),
});

/** The form's line as it is saved. */
export const lineData = (form: LineForm) => ({
  ...(form.id ? { id: form.id } : {}),
  date: orNull(form.date),
  category: orNull(form.category),
  merchant: orNull(form.merchant),
  description: orNull(form.description),
  amount: numberOrNull(form.amount),
  currency: form.currency,
  usdAmount: form.currency === "USD" ? null : numberOrNull(form.usdAmount),
  paidWith: form.paidWith,
  missingReceiptReason: form.receipts.length ? null : orNull(form.missingReceiptReason),
  receipts: form.receipts.map((receipt) => receipt.id),
  items: form.items
    .filter((item) => item.description.trim() || item.amount.trim())
    .map((item) => ({ description: orNull(item.description), amount: numberOrNull(item.amount) })),
  ...categoryDetails(form),
  // Whoever saves the form has seen the details.
  needsCheck: false,
});

/** The expense with what AI read from its receipt; what it could not read stays as it was. */
export const lineFromReading = (reading: ReceiptReading | null, form: LineForm = emptyLine()): LineForm => ({
  ...form,
  ...(reading?.merchant ? { merchant: reading.merchant } : {}),
  ...(reading?.date ? { date: reading.date } : {}),
  ...(reading?.category ? { category: reading.category } : {}),
  ...(reading?.amount && reading.currency ? { amount: String(reading.amount), currency: reading.currency, usdAmount: "" } : {}),
  ...(reading?.items.length ? { items: reading.items.map((item) => ({ description: item.description, amount: String(item.amount) })) } : {}),
});

/** What the items add up to; null when there are none. */
export const itemsTotal = (items: ItemForm[]): number | null =>
  items.some((item) => item.amount.trim()) ? items.reduce((sum, item) => sum + Math.round(Number(item.amount || 0) * 100), 0) / 100 : null;

type SavedLine = { id?: string | null };

/** The saved lines with this one replaced, or added when it is new (or was removed elsewhere). */
export const putLine = <T extends SavedLine>(saved: T[], line: T): T[] =>
  line.id && saved.some(({ id }) => id === line.id) ? saved.map((other) => (other.id === line.id ? line : other)) : [...saved, line];

const labelOf = (options: readonly { label: string; value: string }[], value: string | null | undefined) =>
  options.find((option) => option.value === value)?.label;

export const categoryLabel = (value: string | null | undefined) => labelOf(EXPENSE_CATEGORIES, value) ?? "No category yet";
export const paidWithLabel = (value: string) => labelOf(PAID_WITH, value) ?? value;
export const statusLabel = (value: string) => labelOf(REPORT_STATUSES, value) ?? value;

type Named = { category?: string | null; merchant?: string | null; place?: string | null; routeFrom?: string | null; routeTo?: string | null };

/** The shop, the drive, or the allowance's place; empty while there is nothing to call it. */
export function lineName({ category, merchant, place, routeFrom, routeTo }: Named): string {
  if (category === "mileage") return routeFrom?.trim() && routeTo?.trim() ? `${routeFrom.trim()} to ${routeTo.trim()}` : "";
  if (category === "perDiem") return place ? `Meal allowance, ${place}` : "";
  return merchant?.trim() ?? "";
}

/** Categories by group, for a grouped select. */
export const categoryGroups = () => [...Map.groupBy(EXPENSE_CATEGORIES, (category) => category.group)];

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const dollars = (amount: number | null | undefined) => usd.format(amount ?? 0);

/** "EUR 100.00 (US$112.35)" style: the original amount with its USD amount, or just dollars. */
export function amountLabel({ amount, currency, usdAmount }: Pick<LineForm, "amount" | "currency" | "usdAmount">): string {
  if (!amount) return "No amount yet";
  if (currency === "USD") return dollars(Number(amount));
  const original = new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "code" }).format(Number(amount));
  return `${original.replace(/\u00a0/g, " ")} (${usdAmount ? dollars(Number(usdAmount)) : "no USD amount yet"})`;
}

const days = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const months = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long", year: "numeric" });

/** "5 Jan 2027", like the training lists. */
export const dayLabel = (iso: string | null | undefined) => (iso ? days.format(new Date(iso)) : "");

/** "5 Jan 2027 to 9 Jan 2027", "January 2027", or that there is none yet. */
export function periodLabel(report: Pick<ExpenseReport, "period" | "tripFrom" | "tripTo" | "month">): string {
  if (report.period === "month") return report.month ? months.format(new Date(`${report.month}-01`)) : "No month yet";
  if (!report.tripFrom && !report.tripTo) return "No dates yet";
  return `${dayLabel(report.tripFrom) || "?"} to ${dayLabel(report.tripTo) || "?"}`;
}
