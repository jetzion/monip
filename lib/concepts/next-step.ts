import type { ProductConcept } from "../../payload-types";
import type { ConceptAction, ConceptStatus } from "./options";
import { blockingCount, notReady } from "./record";
import type { ConceptTab } from "./tabs";

/** What to do next with a concept: why, and the one button that does it. */
export type NextStep = { text: string; action?: ConceptAction; tab?: ConceptTab; label?: string; canDraft?: boolean };

/** What the bar says when nothing needs working out. */
const TEXT: Record<ConceptStatus, string> = {
  draft: "Add a description or images, save, then start the review.",
  inDiscovery: "The submitter is working on this with the AI product manager.",
  readyForApproval: "Waiting for an admin to check the specification. It cannot be changed until then.",
  readyForFactory: "Approved. Download the PDF, send it yourself, then record when it was sent.",
  withFactory: "Record the factory's questions and sample results under Factory.",
  onHold: "Paused. Resume it to continue where it was.",
  closed: "Finished. An admin can reopen it.",
};

/** The step that moves a concept forward from each status. */
const FORWARD: ConceptAction[] = ["start-review", "approve", "send", "resume"];

type Concept = Pick<ProductConcept, "status" | "conversation" | "openItems" | "spec" | "specIsCurrent">;

export function nextStep(concept: Concept, actions: ConceptAction[]): NextStep {
  if (!actions.includes("request-approval")) return { text: TEXT[concept.status], action: FORWARD.find((action) => actions.includes(action)) };
  const last = concept.conversation?.at(-1);
  if (last?.from !== "ai") {
    return { text: last ? "The AI has not replied to the last answer yet." : "The AI has not looked at this concept yet.", tab: "conversation", label: "Go to the conversation" };
  }
  if (blockingCount(concept.openItems)) return { text: notReady(concept)!, tab: "conversation", label: "Answer the AI" };
  if (!concept.spec?.sections?.length) return { text: "No blocking items are left.", label: "Draft the specification", canDraft: true };
  if (!concept.specIsCurrent) return { text: "The concept changed after the specification was drafted.", label: "Draft it again", canDraft: true };
  return { text: "Check the specification, then ask for approval.", action: "request-approval" };
}
