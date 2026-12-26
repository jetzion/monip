import type { PayloadRequest } from "payload";

import type { ConceptRevision, ProductConcept } from "../../payload-types";
import { completeChat, type ModelMessage } from "../chat/openrouter";
import { siteUrl } from "../site";
import { conceptMessages, forAi } from "./brief";
import { DISCOVERY_SCHEMA } from "./prompt";
import { parseReading, type Reading } from "./record";
import { parseSpec, type SpecDraft } from "./spec";
import { SPEC_SCHEMA } from "./spec-prompt";

/** The tokens cover the model's reasoning and its whole answer. */
const REVIEW = { maxTokens: 12_000, timeoutMs: 150_000, schema: { name: "concept_discovery", schema: DISCOVERY_SCHEMA } };
const DRAFT = { maxTokens: 20_000, timeoutMs: 200_000, schema: { name: "concept_specification", schema: SPEC_SCHEMA } };

/** The AI's next reply and record for this conversation; null when it could not answer. */
export async function askReview(system: string, messages: ModelMessage[]): Promise<Reading | null> {
  const completion = await completeChat({ system, messages, siteUrl: siteUrl(), ...REVIEW });
  return completion.ok ? parseReading(completion.reply) : null;
}

/** The specification the AI writes from these messages; null when it could not. */
export async function askSpec(system: string, messages: ModelMessage[]): Promise<SpecDraft | null> {
  const completion = await completeChat({ system, messages, siteUrl: siteUrl(), ...DRAFT });
  return completion.ok ? parseSpec(completion.reply) : null;
}

type Spec = Partial<Pick<ConceptRevision, "changes" | "readiness">> & { sections?: ConceptRevision["sections"] | null };

export const specText = ({ changes, sections, readiness }: Spec) =>
  [changes && `Changes: ${changes}`, ...(sections ?? []).map(({ title, text }) => `${title}\n${text}`), readiness && `Readiness: ${readiness}`].filter(Boolean).join("\n\n");

/** The concept, then what to write, the current draft, and what was approved before. */
export async function specMessages(concept: ProductConcept, req: PayloadRequest): Promise<ModelMessage[]> {
  const { docs } = await req.payload.find({ collection: "concept-revisions", where: { concept: { equals: concept.id } }, sort: "-revision", limit: 1, depth: 0, req });
  const parts = [
    `Draft the specification for revision ${concept.revision} now.`,
    docs[0] && `Earlier approved specification, revision ${docs[0].revision}:\n\n${specText(docs[0])}`,
    concept.spec?.sections?.length && `Current draft:\n\n${specText(concept.spec)}`,
  ];
  return [...(await conceptMessages(concept, req)), { role: "user", content: forAi(parts.filter(Boolean).join("\n\n"), concept) }];
}
