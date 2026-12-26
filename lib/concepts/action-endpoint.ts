import type { Endpoint, PayloadRequest } from "payload";

import { usesConcepts } from "../../access/roles";
import type { ProductConcept } from "../../payload-types";
import { idOf, refusal } from "../expenses/hooks";
import { lockUntilSaved } from "../expenses/lock";
import { inTransaction } from "../expenses/transaction";
import { CONCEPT_ACTIONS, OUTCOMES, type ConceptAction, type ConceptStatus, type Outcome } from "./options";
import { notifyConcept } from "./notify";
import { notReady } from "./record";
import { snapshotOf } from "./spec";
import { NEEDS_COMMENT, nextStatus } from "./workflow";

type Body = { comment?: unknown; factoryName?: unknown; sentOn?: unknown; outcome?: unknown };

const MAX_TEXT = 1000;

function text(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  if (value.length > MAX_TEXT) throw refusal(`Keep this to ${MAX_TEXT} characters or fewer.`, 400);
  return value.trim();
}

/** The fields each action sets, besides the status and history. */
function changes(action: ConceptAction, concept: ProductConcept, body: Body): Partial<ProductConcept> {
  if (action === "start-review" && !concept.description?.trim() && !concept.files?.length) {
    throw refusal("Add a description or an image first.", 400);
  }
  if (action === "request-approval") {
    const missing = notReady(concept);
    if (missing) throw refusal(missing, 400);
  }
  if (action === "send") {
    const factoryName = text(body.factoryName);
    const sentOn = text(body.sentOn);
    if (!factoryName) throw refusal("Add the factory's name.", 400);
    // Midday, as Payload saves dates: midnight UTC is still the day before in the Americas.
    const sentAt = new Date(`${sentOn}T12:00:00.000Z`);
    if (Number.isNaN(sentAt.getTime())) throw refusal("Add the date it was sent.", 400);
    return { factoryName, sentOn: sentAt.toISOString() };
  }
  if (action === "revise") return { revision: concept.revision + 1 };
  if (action === "hold") return { pausedFrom: concept.status as ConceptProgress };
  if (action === "resume") return { pausedFrom: null };
  if (action === "close") {
    const outcome = OUTCOMES.find(({ value }) => value === body.outcome)?.value;
    if (!outcome) throw refusal("Choose how it ended.", 400);
    // A concept closed while on hold goes back to where it was before the hold.
    return { outcome, pausedFrom: concept.status === "onHold" ? concept.pausedFrom : (concept.status as ConceptProgress) };
  }
  if (action === "reopen") return { outcome: null, pausedFrom: null };
  return {};
}
type ConceptProgress = NonNullable<ProductConcept["pausedFrom"]>;

const outcomeLabel = (outcome: Outcome | null | undefined) => OUTCOMES.find(({ value }) => value === outcome)?.label;

/** What the history says besides the action: who it went to, how it ended, and the comment. */
function note(action: ConceptAction, set: Partial<ProductConcept>, comment: string | null) {
  const detail = action === "send" ? set.factoryName : action === "close" ? outcomeLabel(set.outcome) : action === "revise" ? `Revision ${set.revision}` : null;
  return [detail, comment].filter(Boolean).join(": ") || null;
}

async function act(action: ConceptAction, id: number, req: PayloadRequest) {
  const user = req.user!;
  await lockUntilSaved(`concept-${id}`, req);
  const concept = await req.payload.findByID({ collection: "product-concepts", id, depth: 0, req, overrideAccess: false });
  const body = ((await req.json?.().catch(() => null)) ?? {}) as Body;
  const comment = text(body.comment);

  const state = { status: concept.status, submitterId: idOf(concept.submitter) ?? null, pausedFrom: concept.pausedFrom as ConceptStatus | null };
  const next = nextStatus(action, state, user);
  if ("error" in next) throw refusal(next.error, next.code);
  if (NEEDS_COMMENT.includes(action) && !comment) throw refusal("Add a comment saying why.", 400);

  const set = changes(action, concept, body);
  // Why it is being changed is the AI's next thing to look at.
  if (NEEDS_COMMENT.includes(action)) {
    const message = { from: "staff" as const, at: new Date().toISOString(), byName: user.name || user.email, text: comment! };
    set.specIsCurrent = false;
    set.conversation = [...(concept.conversation ?? []), message];
  }
  if (action === "approve") {
    // What was approved, kept as it is now: later revisions change only the concept.
    await req.payload.create({
      collection: "concept-revisions",
      data: { concept: id, ...snapshotOf(concept), approvedBy: user.id, approvedByName: user.name || user.email, approvedAt: new Date().toISOString() },
      depth: 0,
      req,
    });
  }
  const event = { action, at: new Date().toISOString(), by: user.id, byName: user.name || user.email, comment: note(action, set, comment) };
  return req.payload.update({
    collection: "product-concepts",
    id,
    data: { ...set, status: next.to, history: [...(concept.history ?? []), event] },
    depth: 0,
    req,
    context: { conceptAction: action },
  });
}

/** POST /api/product-concepts/:id/start-review (and approve, send, ...): the only way a concept's status changes. */
export const conceptActionEndpoints: Endpoint[] = CONCEPT_ACTIONS.map(({ value: action }) => ({
  path: `/:id/${action}`,
  method: "post",
  handler: async (req) => {
    if (!usesConcepts(req)) throw refusal("You are not allowed to do this.", 403);
    const doc = await inTransaction(req, () => act(action, Number(req.routeParams?.id), req));
    await notifyConcept(req.payload, action, doc, req.user!.id);
    return Response.json({ doc: { id: doc.id, status: doc.status, revision: doc.revision } });
  },
}));
