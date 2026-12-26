import type { Endpoint, PayloadRequest } from "payload";

import { isPromptOwner } from "../../access/prompt-owner";
import type { ProductConcept } from "../../payload-types";
import { refusal } from "../expenses/hooks";
import { askReview, askSpec, specMessages, specText } from "./ask";
import { conceptMessages } from "./brief";
import { fullInstructions, INSTRUCTIONS, type InstructionsName, instructionsFor, MAX_INSTRUCTIONS } from "./instructions";
import { limitCalls } from "./open";
import type { Reading } from "./record";

/** The concept as it was before the AI's last reply, so it replies again. Its first review starts without its own notes. */
export function beforeLastReply(concept: ProductConcept): ProductConcept {
  const messages = concept.conversation ?? [];
  const conversation = messages.slice(0, messages.findLastIndex(({ from }) => from !== "ai") + 1);
  if (conversation.length) return { ...concept, conversation };
  const byStaff = (entry: { byStaff?: boolean | null }) => Boolean(entry.byStaff);
  return { ...concept, conversation, decisions: concept.decisions?.filter(byStaff), openItems: concept.openItems?.filter(byStaff) };
}

const readingText = ({ reply, decisions, openItems, imageIdea, ready }: Reading) =>
  [
    reply,
    `RECORD\n${decisions.map(({ kind, text }) => `- ${kind}: ${text}`).join("\n") || "- nothing"}`,
    `OPEN ITEMS\n${openItems.map(({ text, blocking, askedOf }) => `- ${blocking ? "blocking" : "not blocking"}, for the ${askedOf}: ${text}`).join("\n") || "- none"}`,
    imageIdea && `PICTURE OFFERED\n${imageIdea}`,
    `Ready for its specification: ${ready ? "yes" : "no"}`,
  ]
    .filter(Boolean)
    .join("\n\n");

/** Asks the AI the same thing with each set of instructions. */
async function answers(name: InstructionsName, concept: ProductConcept, systems: string[], req: PayloadRequest) {
  if (name === "questions") {
    const messages = await conceptMessages(beforeLastReply(concept), req);
    return Promise.all(systems.map(async (system) => { const reading = await askReview(system, messages); return reading && readingText(reading); }));
  }
  // Without the current draft: the AI would keep its wording, and hide the difference.
  const messages = await specMessages({ ...concept, spec: undefined }, req);
  return Promise.all(systems.map(async (system) => { const spec = await askSpec(system, messages); return spec && specText(spec); }));
}

/**
 * POST /api/globals/ai-instructions/try { name, text, concept }: the AI's answer about a concept with the saved
 * instructions and with this unsaved text. For the prompt owner only; nothing is saved.
 */
export const tryEndpoint: Endpoint = {
  path: "/try",
  method: "post",
  handler: async (req) => {
    if (!isPromptOwner(req.user)) throw refusal("You are not allowed to do this.", 403);
    const { name, text, concept: id } = ((await req.json?.().catch(() => null)) ?? {}) as { name?: string; text?: unknown; concept?: unknown };
    if (!name || !Object.hasOwn(INSTRUCTIONS, name) || typeof text !== "string" || !Number.isInteger(id)) throw refusal("Choose a concept first.", 400);
    if (text.length > MAX_INSTRUCTIONS) throw refusal(`Keep this to ${MAX_INSTRUCTIONS} characters or fewer.`, 400);
    const instructions = name as InstructionsName;
    const [saved, draft] = [await instructionsFor(instructions, req), fullInstructions(instructions, text)];
    if (saved === draft) throw refusal("This text is the same as the saved one. Change it first.", 400);

    const concept = await req.payload.findByID({ collection: "product-concepts", id: id as number, depth: 1, req, overrideAccess: false });
    limitCalls(req);
    const [withSaved, withDraft] = await answers(instructions, concept, [saved, draft], req);
    if (!withSaved || !withDraft) throw refusal("The AI product manager could not answer just now. Try again in a minute.", 503);
    return Response.json({ saved: withSaved, draft: withDraft });
  },
};
