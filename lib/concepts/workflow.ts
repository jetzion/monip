import { CONCEPT_ACTIONS, type ConceptAction, type ConceptStatus } from "./options";

type Person = { id: number; role?: string | null };

/** The concept as the rules see it; `pausedFrom` is its status before it was held or closed. */
export type ConceptState = { status: ConceptStatus; submitterId: number | null; pausedFrom?: ConceptStatus | null };

const OPEN: ConceptStatus[] = ["draft", "inDiscovery", "readyForApproval", "readyForFactory", "withFactory"];

const FROM: Record<ConceptAction, ConceptStatus[]> = {
  "start-review": ["draft"],
  "request-approval": ["inDiscovery"],
  withdraw: ["readyForApproval"],
  approve: ["readyForApproval"],
  return: ["readyForApproval"],
  send: ["readyForFactory"],
  revise: ["readyForFactory", "withFactory"],
  hold: OPEN,
  resume: ["onHold"],
  close: [...OPEN, "onHold"],
  reopen: ["closed"],
};

/** Where each action leads; `resume` and `reopen` go back to the status before. */
const TO: Partial<Record<ConceptAction, ConceptStatus>> = {
  "start-review": "inDiscovery",
  "request-approval": "readyForApproval",
  withdraw: "inDiscovery",
  approve: "readyForFactory",
  return: "inDiscovery",
  send: "withFactory",
  revise: "inDiscovery",
  hold: "onHold",
  close: "closed",
};

const ADMIN_ONLY: ConceptAction[] = ["approve", "return", "reopen"];
/** These need a comment saying why. */
export const NEEDS_COMMENT: ConceptAction[] = ["return", "revise"];

/** Admins and supervisors work on every concept; trainers and employees on their own. */
export const canWorkOn = (user: Person, submitterId: number | null) =>
  user.role === "admin" || user.role === "supervisor" || ((user.role === "trainer" || user.role === "employee") && submitterId === user.id);

const mayAct = (action: ConceptAction, user: Person, submitterId: number | null) =>
  ADMIN_ONLY.includes(action) ? user.role === "admin" : canWorkOn(user, submitterId);

/** The status the action leads to, or why it is refused. */
export function nextStatus(action: ConceptAction, concept: ConceptState, user: Person): { to: ConceptStatus } | { error: string; code: 400 | 403 } {
  if (!mayAct(action, user, concept.submitterId)) return { error: "You are not allowed to do this.", code: 403 };
  if (!FROM[action].includes(concept.status)) return { error: "This concept's status has changed. Reload the page.", code: 400 };
  return { to: TO[action] ?? concept.pausedFrom ?? "inDiscovery" };
}

/** The actions this person can take now. */
export const availableActions = (concept: ConceptState, user: Person): ConceptAction[] =>
  CONCEPT_ACTIONS.map(({ value }) => value).filter((action) => "to" in nextStatus(action, concept, user));
