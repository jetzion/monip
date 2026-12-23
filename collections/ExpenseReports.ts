import type { Access, CollectionConfig, FieldAccess, Where } from "payload";

import { claimsExpenses, expensesReadableBy, isAdminField, isAdminUser } from "../access/roles";
import { reportActionEndpoints } from "../lib/expenses/action-endpoint";
import { deleteReceipts, prepareReport } from "../lib/expenses/hooks";
import { exportEndpoints } from "../lib/expenses/export-endpoints";
import { lineEndpoints } from "../lib/expenses/lines";
import { CURRENCIES, EDITABLE_STATUSES, EXPENSE_CATEGORIES, HISTORY_ACTIONS, PAID_WITH, REPORT_STATUSES } from "../lib/expenses/options";
import { scanLinkEndpoint } from "../lib/expenses/scan-endpoints";
import { amountError, itemAmountError, monthError, nightsError } from "../lib/expenses/report";

const never: FieldAccess = () => false;
/** Set by the server (lib/expenses/hooks.ts), never by the person saving. */
const setByServer = { access: { create: never, update: never }, admin: { readOnly: true } };
const dayOnly = { date: { pickerAppearance: "dayOnly" as const, displayFormat: "d MMM yyyy" } };

/** Admins reach anyone's report in `adminStatuses`; everyone else only their own in `ownStatuses`. */
const inStatus =
  (adminStatuses: string[], ownStatuses: string[]): Access =>
  ({ req }) => {
    if (isAdminUser(req)) return { status: { in: adminStatuses } };
    if (!claimsExpenses(req) || !req.user) return false;
    const own: Where = { and: [{ status: { in: ownStatuses } }, { claimant: { equals: req.user.id } }] };
    return own;
  };

/**
 * Work costs claimed for a trip or a month (docs/briefs/EXPENSES.md). A draft may be
 * incomplete: only formats and ownership are checked on save, the rest on submit. The
 * status changes only through lib/expenses/action-endpoint.ts. Its list and page in the admin
 * are our own (components/admin/Expense*).
 */
export const ExpenseReports: CollectionConfig = {
  slug: "expense-reports",
  labels: { singular: "Expense report", plural: "Expense reports" },
  admin: {
    group: "Expenses",
    hidden: ({ user }) => (user as { role?: string } | null)?.role === "editor",
    useAsTitle: "number",
    components: {
      views: {
        list: { Component: "/components/admin/ExpenseListView#ExpenseListView" },
        edit: { root: { Component: "/components/admin/ExpenseReportView#ExpenseReportView" } },
      },
    },
  },
  defaultSort: "-createdAt",
  access: {
    read: expensesReadableBy("claimant", "status"),
    create: ({ req }) => claimsExpenses(req),
    update: inStatus(EDITABLE_STATUSES, EDITABLE_STATUSES),
    delete: inStatus(REPORT_STATUSES.map(({ value }) => value), ["draft"]),
  },
  endpoints: [...reportActionEndpoints, ...lineEndpoints, scanLinkEndpoint, ...exportEndpoints],
  hooks: { beforeChange: [prepareReport], afterDelete: [deleteReceipts] },
  fields: [
    { name: "number", type: "text", unique: true, index: true, ...setByServer },
    {
      name: "status",
      type: "select",
      required: true,
      defaultValue: "draft",
      index: true,
      options: [...REPORT_STATUSES],
      ...setByServer,
    },
    {
      // Not required, so a report outlives a deleted account; claimantName stays.
      name: "claimant",
      type: "relationship",
      relationTo: "users",
      index: true,
      access: { create: isAdminField, update: never },
      admin: { description: "Admins can choose someone else; otherwise you." },
    },
    { name: "claimantName", label: "Claimant name", type: "text", ...setByServer },
    { name: "purpose", type: "text", maxLength: 200 },
    {
      name: "period",
      type: "select",
      required: true,
      defaultValue: "trip",
      options: [
        { label: "Trip", value: "trip" },
        { label: "Month", value: "month" },
      ],
    },
    { name: "tripFrom", label: "Trip from", type: "date", admin: dayOnly },
    { name: "tripTo", label: "Trip to", type: "date", admin: dayOnly },
    { name: "month", type: "text", validate: (value: string | null | undefined) => monthError(value) },
    { name: "sessions", label: "Training sessions", type: "relationship", relationTo: "training-sessions", hasMany: true },
    {
      name: "lines",
      label: "Expenses",
      type: "array",
      maxRows: 200,
      fields: [
        { name: "date", type: "date", admin: dayOnly },
        { name: "category", type: "select", options: EXPENSE_CATEGORIES.map(({ label, value }) => ({ label, value })) },
        { name: "merchant", type: "text", maxLength: 200 },
        { name: "description", type: "text", maxLength: 500 },
        { name: "amount", type: "number", validate: (value: number | null | undefined) => amountError(value) },
        { name: "currency", type: "select", required: true, defaultValue: "USD", options: [...CURRENCIES] },
        {
          name: "usdAmount",
          label: "Amount in USD",
          type: "number",
          validate: (value: number | null | undefined) => amountError(value),
          admin: { description: "For other currencies: the USD amount on your card statement." },
        },
        { name: "paidWith", label: "Paid with", type: "select", required: true, defaultValue: "personalCard", options: [...PAID_WITH] },
        // Details some categories need (lib/expenses/rates.ts).
        { name: "people", label: "Who was there", type: "text", maxLength: 500 },
        { name: "place", type: "text", maxLength: 200 },
        { name: "partialDay", label: "First or last day of travel", type: "checkbox", defaultValue: false },
        { name: "routeFrom", label: "Drove from", type: "text", maxLength: 200 },
        { name: "routeTo", label: "Drove to", type: "text", maxLength: 200 },
        { name: "miles", type: "number", min: 0.1, max: 10000 },
        { name: "nights", type: "number", validate: (value: number | null | undefined) => nightsError(value) },
        { name: "receipts", type: "upload", relationTo: "receipts", hasMany: true, maxRows: 10 },
        { name: "approvedAmount", label: "Approved (USD)", type: "number", ...setByServer },
        {
          // What is on the receipt, line by line.
          name: "items",
          type: "array",
          maxRows: 100,
          fields: [
            { name: "description", type: "text", maxLength: 200 },
            { name: "amount", type: "number", validate: (value: number | null | undefined) => itemAmountError(value) },
          ],
        },
        // Filled in by AI from the receipt and not yet saved by a person.
        { name: "needsCheck", label: "Read by AI, not checked", type: "checkbox", defaultValue: false },
        { name: "missingReceiptReason", label: "Why is there no receipt?", type: "text", maxLength: 500 },
      ],
    },
    { name: "claimedTotal", label: "Claimed (USD)", type: "number", ...setByServer },
    { name: "approvedTotal", label: "Approved (USD)", type: "number", ...setByServer },
    { name: "reimbursableTotal", label: "To pay back (USD)", type: "number", ...setByServer },
    { name: "notes", label: "Notes to approver", type: "textarea", maxLength: 2000 },
    { name: "submittedAt", label: "Submitted", type: "date", ...setByServer },
    { name: "paidOn", label: "Paid on", type: "date", ...setByServer },
    { name: "paidMethod", label: "Paid by", type: "text", ...setByServer },
    { name: "paidReference", label: "Payment reference", type: "text", ...setByServer },
    {
      name: "history",
      type: "array",
      ...setByServer,
      fields: [
        { name: "action", type: "select", required: true, options: [...HISTORY_ACTIONS] },
        { name: "at", type: "date", required: true },
        { name: "by", type: "relationship", relationTo: "users" },
        { name: "byName", type: "text" },
        { name: "comment", type: "textarea" },
      ],
    },
  ],
};
