import type { CollectionConfig } from "payload";

import { isAdmin, usesConcepts } from "../access/roles";
import { checkConceptFile, CONCEPT_MIME_TYPES } from "../lib/concepts/files";
import { privateFileHeaders } from "../lib/receipts/private-blob";
import { uniqueName } from "./Receipts";

/**
 * Images, drawings, and artwork of product concepts. Confidential: stored privately, never in
 * the public Media library, and served only through Payload's access-checked file route. Not in
 * the admin menu: files are used from their concept, and deleted with it.
 */
export const ConceptFiles: CollectionConfig = {
  slug: "concept-files",
  labels: { singular: "Concept file", plural: "Concept files" },
  admin: { hidden: true },
  access: {
    read: ({ req }) => usesConcepts(req),
    create: ({ req }) => usesConcepts(req),
    // An approved concept's files must not change: replace one by removing it and adding another.
    update: () => false,
    delete: isAdmin,
  },
  hooks: { beforeOperation: [checkConceptFile, uniqueName] },
  upload: { mimeTypes: CONCEPT_MIME_TYPES, pasteURL: false, modifyResponseHeaders: ({ headers }) => privateFileHeaders(headers) },
  // Set only by the server, when the AI draws a picture (lib/concepts/picture-endpoint.ts).
  fields: [{ name: "aiGenerated", type: "checkbox", access: { create: () => false, update: () => false }, admin: { hidden: true } }],
};
