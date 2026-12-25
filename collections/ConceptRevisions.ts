import type { CollectionConfig } from "payload";

import { usesConcepts } from "../access/roles";
import { STANDINGS } from "../lib/concepts/options";

/**
 * Approved specifications of product concepts, one for each revision. Written once, on approval
 * (lib/concepts/action-endpoint.ts), and never changed; deleted only with their concept. The PDF
 * is made from these. Already without the customer's and factory's names.
 */
export const ConceptRevisions: CollectionConfig = {
  slug: "concept-revisions",
  labels: { singular: "Approved specification", plural: "Approved specifications" },
  admin: { hidden: true },
  access: { read: ({ req }) => usesConcepts(req), create: () => false, update: () => false, delete: () => false },
  indexes: [{ fields: ["concept", "revision"], unique: true }],
  fields: [
    { name: "concept", type: "relationship", relationTo: "product-concepts", required: true, index: true },
    { name: "revision", type: "number", required: true },
    { name: "name", type: "text", required: true },
    { name: "changes", type: "textarea" },
    {
      name: "sections",
      type: "array",
      required: true,
      fields: [
        { name: "title", type: "text", required: true },
        { name: "text", type: "textarea", required: true },
      ],
    },
    { name: "readiness", type: "textarea" },
    { name: "targetCost", type: "number" },
    {
      name: "files",
      type: "array",
      fields: [
        { name: "file", type: "upload", relationTo: "concept-files", required: true },
        { name: "number", type: "number", required: true },
        { name: "note", type: "text" },
        { name: "standing", type: "select", required: true, options: [...STANDINGS] },
        { name: "aiGenerated", type: "checkbox" },
      ],
    },
    { name: "approvedBy", type: "relationship", relationTo: "users" },
    { name: "approvedByName", type: "text", required: true },
    { name: "approvedAt", type: "date", required: true },
  ],
};
