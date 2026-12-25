import type { CollectionAfterDeleteHook, CollectionBeforeChangeHook, CollectionBeforeDeleteHook } from "payload";

import type { ProductConcept } from "../../payload-types";
import { idOf, refusal } from "../expenses/hooks";
import { lockUntilSaved } from "../expenses/lock";
import { type Decision, markStaffEdits, type OpenItem } from "./record";

const DECISION_FIELDS: (keyof Decision)[] = ["kind", "text"];
const OPEN_ITEM_FIELDS: (keyof OpenItem)[] = ["text", "blocking", "askedOf"];

/** Sets what people cannot: whose concept it is, and where it starts; and refuses an edit made while its status changed. */
export const prepareConcept: CollectionBeforeChangeHook<ProductConcept> = async ({ data, originalDoc, operation, req, context }) => {
  if (operation === "create") {
    return {
      ...data,
      status: "draft",
      revision: 1,
      submitter: req.user?.id,
      submitterName: req.user?.name || req.user?.email,
      pausedFrom: null,
      outcome: null,
      history: [],
      conversation: [],
      decisions: markStaffEdits(data.decisions, [], DECISION_FIELDS),
      openItems: markStaffEdits(data.openItems, [], OPEN_ITEM_FIELDS),
    };
  }
  // Status changes (action-endpoint.ts) hold the lock already.
  if (context.conceptAction || !originalDoc) return data;
  await lockUntilSaved(`concept-${originalDoc.id}`, req);
  const { status } = await req.payload.findByID({ collection: "product-concepts", id: originalDoc.id, depth: 0, select: { status: true }, req });
  if (status !== originalDoc.status) throw refusal("This concept's status has changed. Reload the page.", 400);
  return {
    ...data,
    decisions: markStaffEdits(data.decisions, originalDoc.decisions, DECISION_FIELDS),
    openItems: markStaffEdits(data.openItems, originalDoc.openItems, OPEN_ITEM_FIELDS),
  };
};

/** Quotes belong to their concept. */
export const deleteQuotes: CollectionBeforeDeleteHook = async ({ id, req }) => {
  await req.payload.delete({ collection: "concept-quotes", where: { concept: { equals: id } }, req });
};

/** A deleted concept's files go with it, except any that another concept uses. */
export const deleteFiles: CollectionAfterDeleteHook<ProductConcept> = async ({ doc, req }) => {
  for (const id of new Set((doc.files ?? []).flatMap(({ file }) => idOf(file) ?? []))) {
    const { totalDocs } = await req.payload.count({ collection: "product-concepts", where: { "files.file": { equals: id } }, req });
    if (!totalDocs) await req.payload.delete({ collection: "concept-files", id, req });
  }
};
