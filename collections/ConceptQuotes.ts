import type { CollectionConfig } from "payload";

import { isAdmin } from "../access/roles";
import { checkConceptFile } from "../lib/concepts/files";
import { QUOTE_CURRENCIES } from "../lib/concepts/options";
import { privateFileHeaders } from "../lib/receipts/private-blob";
import { uniqueName } from "./Receipts";

/**
 * Factories' prices for a concept, with an optional file. Admins only, so quotes are kept
 * apart from the concept: its data, history, and files never hold them.
 */
export const ConceptQuotes: CollectionConfig = {
  slug: "concept-quotes",
  labels: { singular: "Factory quote", plural: "Factory quotes" },
  // Used from the concept's page, not the menu.
  admin: { hidden: true, useAsTitle: "factoryName" },
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  disableDuplicate: true,
  hooks: { beforeOperation: [checkConceptFile, uniqueName] },
  upload: {
    filesRequiredOnCreate: false,
    pasteURL: false,
    mimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
    modifyResponseHeaders: ({ headers }) => privateFileHeaders(headers),
  },
  fields: [
    { name: "concept", type: "relationship", relationTo: "product-concepts", required: true, index: true },
    { name: "factoryName", label: "Factory", type: "text", required: true, maxLength: 200 },
    {
      type: "row",
      fields: [
        { name: "amount", label: "Price per unit", type: "number", required: true, min: 0 },
        { name: "currency", type: "select", required: true, defaultValue: "USD", options: QUOTE_CURRENCIES },
        { name: "quantity", label: "For a quantity of", type: "number", min: 1 },
      ],
    },
    { name: "quotedOn", label: "Date", type: "date", required: true, admin: { date: { pickerAppearance: "dayOnly", displayFormat: "d MMM yyyy" } } },
    { name: "note", type: "textarea", maxLength: 2000 },
  ],
};
