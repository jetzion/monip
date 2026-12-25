import type { Endpoint, PayloadRequest } from "payload";

import { usesConcepts } from "../../access/roles";
import type { ProductConcept } from "../../payload-types";
import { completeChat } from "../chat/openrouter";
import { createRateLimiter } from "../chat/rate-limit";
import { idOf, refusal } from "../expenses/hooks";
import { lockUntilSaved } from "../expenses/lock";
import { inTransaction } from "../expenses/transaction";
import { siteUrl } from "../site";
import { conceptMessages } from "./brief";
import { DISCOVERY_PROMPT, DISCOVERY_SCHEMA } from "./prompt";
import { mergeEntries, parseReading, type Reading } from "./record";
import { canWorkOn } from "./workflow";

export const MAX_MESSAGE = 4000;
/** Covers the model's reasoning, its reply, and the whole record. */
const MAX_TOKENS = 12_000;
const TIMEOUT_MS = 150_000;
const CHANGED = "This concept changed in the meantime. Reload the page.";

const allow = createRateLimiter({ limit: 30, windowMs: 10 * 60 * 1000 });

/** The concept, if this person can work on it now. Files come with it. */
async function openConcept(id: number, req: PayloadRequest): Promise<ProductConcept> {
  const concept = await req.payload.findByID({ collection: "product-concepts", id, depth: 1, req, overrideAccess: false });
  if (!canWorkOn(req.user!, idOf(concept.submitter) ?? null)) throw refusal("You are not allowed to do this.", 403);
  if (concept.status !== "inDiscovery") throw refusal("The conversation is open only while a concept is in discovery.", 400);
  return concept;
}

const save = (id: number, data: Partial<ProductConcept>, req: PayloadRequest) =>
  req.payload.update({ collection: "product-concepts", id, data, depth: 1, req, context: { conceptAction: "discuss" } });

/** Saves what the person wrote first, so it is kept if the AI is unavailable. */
const addMessage = (id: number, text: string, req: PayloadRequest) =>
  inTransaction(req, async () => {
    await lockUntilSaved(`concept-${id}`, req);
    const concept = await openConcept(id, req);
    const user = req.user!;
    const message = { from: "staff" as const, at: new Date().toISOString(), byName: user.name || user.email, text };
    return save(id, { conversation: [...(concept.conversation ?? []), message] }, req);
  });

/** Adds the AI's answer to the concept as it is now: staff may have corrected the record while it was thinking. */
const addReading = (id: number, asked: number, { reply, decisions, openItems, ready }: Reading, req: PayloadRequest) =>
  inTransaction(req, async () => {
    await lockUntilSaved(`concept-${id}`, req);
    const concept = await openConcept(id, req);
    if ((concept.conversation ?? []).length !== asked) throw refusal(CHANGED, 409);
    const message = { from: "ai" as const, at: new Date().toISOString(), text: reply, ready };
    return save(
      id,
      {
        conversation: [...(concept.conversation ?? []), message],
        decisions: mergeEntries(concept.decisions, decisions),
        openItems: mergeEntries(concept.openItems, openItems),
      },
      req,
    );
  });

/**
 * POST /api/product-concepts/:id/discuss { message? }: adds the person's message and the AI product
 * manager's answer, and updates the record. Without a message it asks again, or for the first review.
 */
export const discussEndpoint: Endpoint = {
  path: "/:id/discuss",
  method: "post",
  handler: async (req) => {
    if (!usesConcepts(req)) throw refusal("You are not allowed to do this.", 403);
    const id = Number(req.routeParams?.id);
    const body = ((await req.json?.().catch(() => null)) ?? {}) as { message?: unknown };
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (message.length > MAX_MESSAGE) throw refusal(`Keep this to ${MAX_MESSAGE} characters or fewer.`, 400);

    let concept = await openConcept(id, req);
    if (!message && concept.conversation?.at(-1)?.from === "ai") throw refusal("Write an answer first.", 400);
    if (!allow(String(req.user!.id))) throw refusal("Too many messages in a short time. Wait a few minutes.", 429);
    if (message) concept = await addMessage(id, message, req);

    const completion = await completeChat({
      system: DISCOVERY_PROMPT,
      messages: await conceptMessages(concept, req),
      siteUrl: siteUrl(),
      maxTokens: MAX_TOKENS,
      timeoutMs: TIMEOUT_MS,
      schema: { name: "concept_discovery", schema: DISCOVERY_SCHEMA },
    });
    const reading = completion.ok ? parseReading(completion.reply) : null;
    if (!reading) throw refusal(`The AI product manager could not answer just now. ${message ? "Your message is saved. " : ""}Try again in a minute.`, 503);
    await addReading(id, (concept.conversation ?? []).length, reading, req);
    return Response.json({ ok: true });
  },
};
