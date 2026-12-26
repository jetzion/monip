import type { Endpoint, PayloadRequest } from "payload";

import { usesConcepts } from "../../access/roles";
import type { ConceptRevision, ProductConcept } from "../../payload-types";
import { completeChat } from "../chat/openrouter";
import { refusal } from "../expenses/hooks";
import { lockUntilSaved } from "../expenses/lock";
import { inTransaction } from "../expenses/transaction";
import { siteUrl } from "../site";
import { conceptMessages, forAi } from "./brief";
import { instructionsFor } from "./instructions";
import { CHANGED, limitCalls, openConcept, saveConcept } from "./open";
import { blockingCount } from "./record";
import { parseSpec } from "./spec";
import { SPEC_SCHEMA } from "./spec-prompt";

/** Covers the model's reasoning and a long specification. */
const MAX_TOKENS = 20_000;
const TIMEOUT_MS = 200_000;

type Spec = Partial<Pick<ConceptRevision, "changes" | "readiness">> & { sections?: ConceptRevision["sections"] | null };
const specText = ({ changes, sections, readiness }: Spec) =>
  [changes && `Changes: ${changes}`, ...(sections ?? []).map(({ title, text }) => `${title}\n${text}`), readiness && `Readiness: ${readiness}`].filter(Boolean).join("\n\n");

/** The last thing the AI reads: what to write, the current draft, and what was approved before. */
async function request(concept: ProductConcept, req: PayloadRequest): Promise<string> {
  const { docs } = await req.payload.find({ collection: "concept-revisions", where: { concept: { equals: concept.id } }, sort: "-revision", limit: 1, depth: 0, req });
  const parts = [
    `Draft the specification for revision ${concept.revision} now.`,
    docs[0] && `Earlier approved specification, revision ${docs[0].revision}:\n\n${specText(docs[0])}`,
    concept.spec?.sections?.length && `Current draft:\n\n${specText(concept.spec)}`,
  ];
  return forAi(parts.filter(Boolean).join("\n\n"), concept);
}

/** POST /api/product-concepts/:id/draft: the AI writes the specification from the record; staff can then edit it. */
export const draftEndpoint: Endpoint = {
  path: "/:id/draft",
  method: "post",
  handler: async (req) => {
    if (!usesConcepts(req)) throw refusal("You are not allowed to do this.", 403);
    const id = Number(req.routeParams?.id);
    const concept = await openConcept(id, req);
    if (concept.conversation?.at(-1)?.from !== "ai") throw refusal("Ask the AI to review the concept first.", 400);
    if (blockingCount(concept.openItems)) throw refusal("Resolve the blocking items first.", 400);
    limitCalls(req);

    const completion = await completeChat({
      system: await instructionsFor("specification", req),
      messages: [...(await conceptMessages(concept, req)), { role: "user", content: await request(concept, req) }],
      siteUrl: siteUrl(),
      maxTokens: MAX_TOKENS,
      timeoutMs: TIMEOUT_MS,
      schema: { name: "concept_specification", schema: SPEC_SCHEMA },
    });
    const spec = completion.ok ? parseSpec(completion.reply) : null;
    if (!spec) throw refusal("The AI product manager could not draft the specification just now. Try again in a minute.", 503);

    await inTransaction(req, async () => {
      await lockUntilSaved(`concept-${id}`, req);
      // Drafted from what is no longer there, or over someone's edit.
      if ((await openConcept(id, req)).updatedAt !== concept.updatedAt) throw refusal(CHANGED, 409);
      await saveConcept(id, { spec, specIsCurrent: true }, req);
    });
    return Response.json({ ok: true });
  },
};
