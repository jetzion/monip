import type { CollectionAfterDeleteHook, CollectionBeforeChangeHook, CollectionBeforeDeleteHook } from "payload";

import type { ConceptFile, ProductConcept } from "../../payload-types";
import { idOf, refusal } from "../expenses/hooks";
import { lockUntilSaved } from "../expenses/lock";
import { type Decision, markStaffEdits, type OpenItem } from "./record";
import { outdatesSpec } from "./spec";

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
      spec: { changes: null, sections: [], readiness: null },
      specIsCurrent: false,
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
    ...(outdatesSpec(data, originalDoc) && { specIsCurrent: false }),
    decisions: markStaffEdits(data.decisions, originalDoc.decisions, DECISION_FIELDS),
    openItems: markStaffEdits(data.openItems, originalDoc.openItems, OPEN_ITEM_FIELDS),
  };
};

type FileRows = { file: number | ConceptFile }[] | null | undefined;
const fileIds = (rows: FileRows) => (rows ?? []).flatMap(({ file }) => idOf(file) ?? []);

/** Quotes and approved specifications belong to their concept. */
export const deleteParts: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const where = { concept: { equals: id } };
  await req.payload.delete({ collection: "concept-quotes", where, req });
  const { docs } = await req.payload.find({ collection: "concept-revisions", where, pagination: false, depth: 0, req });
  // An earlier revision may hold files the concept no longer does. On `req`: the calls above replace its context.
  req.context.revisionFiles = [...((req.context.revisionFiles as number[] | undefined) ?? []), ...docs.flatMap(({ files }) => fileIds(files))];
  await req.payload.delete({ collection: "concept-revisions", where, req });
};

/** A deleted concept's files go with it, except any that another concept uses. */
export const deleteFiles: CollectionAfterDeleteHook<ProductConcept> = async ({ doc, req }) => {
  for (const id of new Set([...fileIds(doc.files), ...((req.context.revisionFiles as number[] | undefined) ?? [])])) {
    const where = { "files.file": { equals: id } };
    const uses = await Promise.all([req.payload.count({ collection: "product-concepts", where, req }), req.payload.count({ collection: "concept-revisions", where, req })]);
    if (uses.every(({ totalDocs }) => !totalDocs)) await req.payload.delete({ collection: "concept-files", where: { id: { equals: id } }, req });
  }
};
