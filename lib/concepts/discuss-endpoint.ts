import type { Endpoint, PayloadRequest } from "payload";

import { usesConcepts } from "../../access/roles";
import { completeChat } from "../chat/openrouter";
import { refusal } from "../expenses/hooks";
import { lockUntilSaved } from "../expenses/lock";
import { inTransaction } from "../expenses/transaction";
import { siteUrl } from "../site";
import { type Answer, answerConfig, answerText } from "./answer";
import { conceptMessages } from "./brief";
import { instructionsFor } from "./instructions";
import { CHANGED, limitCalls, openConcept, saveConcept } from "./open";
import { DISCOVERY_SCHEMA } from "./prompt";
import { mergeEntries, parseReading, type Reading } from "./record";

export const MAX_MESSAGE = 4000;
/** Covers the model's reasoning, its reply, and the whole record. */
const MAX_TOKENS = 12_000;
const TIMEOUT_MS = 150_000;

/** Saves what the person wrote first, so it is kept if the AI is unavailable. */
const addMessage = (id: number, text: string, rich: Answer, req: PayloadRequest) =>
  inTransaction(req, async () => {
    await lockUntilSaved(`concept-${id}`, req);
    const concept = await openConcept(id, req);
    const user = req.user!;
    const message = { from: "staff" as const, at: new Date().toISOString(), byName: user.name || user.email, text, rich };
    return saveConcept(id, { conversation: [...(concept.conversation ?? []), message], specIsCurrent: false }, req);
  });

/** Adds the AI's answer to the concept as it is now: staff may have corrected the record while it was thinking. */
const addReading = (id: number, asked: number, { reply, decisions, openItems, imageIdea, ready }: Reading, req: PayloadRequest) =>
  inTransaction(req, async () => {
    await lockUntilSaved(`concept-${id}`, req);
    const concept = await openConcept(id, req);
    if ((concept.conversation ?? []).length !== asked) throw refusal(CHANGED, 409);
    const message = { from: "ai" as const, at: new Date().toISOString(), text: reply, imageIdea, ready };
    return saveConcept(
      id,
      {
        conversation: [...(concept.conversation ?? []), message],
        decisions: mergeEntries(concept.decisions, decisions),
        openItems: mergeEntries(concept.openItems, openItems),
        specIsCurrent: false,
      },
      req,
    );
  });

/**
 * POST /api/product-concepts/:id/discuss { answer? }: adds the person's answer (rich text) and the AI product
 * manager's answer, and updates the record. Without an answer it asks again, or for the first review.
 */
export const discussEndpoint: Endpoint = {
  path: "/:id/discuss",
  method: "post",
  handler: async (req) => {
    if (!usesConcepts(req)) throw refusal("You are not allowed to do this.", 403);
    const id = Number(req.routeParams?.id);
    const body = ((await req.json?.().catch(() => null)) ?? {}) as { answer?: Answer };
    const message = body.answer ? answerText(body.answer, answerConfig(req)) : "";
    if (body.answer && !message) throw refusal("Write an answer first.", 400);
    if (message.length > MAX_MESSAGE) throw refusal(`Keep this to ${MAX_MESSAGE} characters or fewer.`, 400);

    let concept = await openConcept(id, req);
    if (!message && concept.conversation?.at(-1)?.from === "ai") throw refusal("Write an answer first.", 400);
    limitCalls(req);
    if (message) concept = await addMessage(id, message, body.answer!, req);

    const completion = await completeChat({
      system: await instructionsFor("questions", req),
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
