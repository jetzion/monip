import type { Access, CollectionBeforeChangeHook, CollectionConfig, Where } from "payload";

import { claimsExpenses, expensesReadableBy, isAdminUser } from "../access/roles";
import { EDITABLE_STATUSES, REPORT_STATUSES } from "../lib/expenses/options";
import { PRIVATE_CACHE_CONTROL } from "../lib/receipts/private-blob";

/** iPhones convert HEIC photos to JPEG when a file field accepts only these. */
export const RECEIPT_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

/** Admins delete any receipt, others only their own, while its report can still be changed. */
const adminOrOwner: Access = ({ req }) => {
  const unlocked: Where = { reportStatus: { in: EDITABLE_STATUSES } };
  if (isAdminUser(req)) return unlocked;
  if (!claimsExpenses(req) || !req.user) return false;
  return { and: [unlocked, { owner: { equals: req.user.id } }] };
};

/** The receipt belongs to whoever uploads it. */
const setOwner: CollectionBeforeChangeHook = ({ data, operation, req }) =>
  operation === "create" && req.user ? { ...data, owner: req.user.id } : data;

/**
 * Expense receipts (docs/briefs/EXPENSES.md section 7). They show names, addresses, and
 * partial card numbers, so they are kept apart from the public Media library, in a private
 * Blob store, and served only through Payload's access-checked file route. Not in the admin
 * menu: receipts are used from expense reports.
 */
export const Receipts: CollectionConfig = {
  slug: "receipts",
  labels: { singular: "Receipt", plural: "Receipts" },
  admin: { hidden: true },
  access: {
    read: expensesReadableBy("owner", "reportStatus"),
    create: ({ req }) => claimsExpenses(req),
    // A receipt is evidence: replace it by deleting it and uploading another.
    update: () => false,
    delete: adminOrOwner,
  },
  hooks: { beforeChange: [setOwner] },
  upload: {
    mimeTypes: RECEIPT_MIME_TYPES,
    // Legible, but far smaller than a phone photo; also drops the photo's location data.
    resizeOptions: { width: 2400, height: 2400, fit: "inside", withoutEnlargement: true },
    modifyResponseHeaders: ({ headers }) => {
      headers.set("Cache-Control", PRIVATE_CACHE_CONTROL);
      return headers;
    },
  },
  fields: [
    // Not required, so receipts outlive a deleted account; only admins see them then.
    { name: "owner", type: "relationship", relationTo: "users", index: true, admin: { readOnly: true } },
    {
      // Its report's status, set by the workflow; "draft" until the report is first submitted.
      name: "reportStatus",
      type: "select",
      required: true,
      defaultValue: "draft",
      options: [...REPORT_STATUSES],
      access: { create: () => false },
      admin: { readOnly: true },
    },
  ],
};
