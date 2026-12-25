/** Concept statuses, in order (monip-group-product-manager-prompt.md, Part 1 section 3). */
export const CONCEPT_STATUSES = [
  { label: "Draft", value: "draft" },
  { label: "In discovery", value: "inDiscovery" },
  { label: "Ready for approval", value: "readyForApproval" },
  { label: "Ready for factory review", value: "readyForFactory" },
  { label: "With factory", value: "withFactory" },
  { label: "On hold", value: "onHold" },
  { label: "Closed", value: "closed" },
] as const;
export type ConceptStatus = (typeof CONCEPT_STATUSES)[number]["value"];

export const OUTCOMES = [
  { label: "Going to production", value: "production" },
  { label: "Not going ahead", value: "notGoingAhead" },
] as const;
export type Outcome = (typeof OUTCOMES)[number]["value"];

/** What people can do to a concept's status: the button, and how the history tells it. */
export const CONCEPT_ACTIONS = [
  { value: "start-review", button: "Start review", label: "Review started" },
  { value: "request-approval", button: "Ask for approval", label: "Approval requested" },
  { value: "withdraw", button: "Withdraw request", label: "Approval request withdrawn" },
  { value: "approve", button: "Approve", label: "Approved" },
  { value: "return", button: "Return for changes", label: "Returned for changes" },
  { value: "send", button: "Record as sent to factory", label: "Sent to factory" },
  { value: "revise", button: "Start a new revision", label: "New revision started" },
  { value: "hold", button: "Put on hold", label: "Put on hold" },
  { value: "resume", button: "Resume", label: "Resumed" },
  { value: "close", button: "Close", label: "Closed" },
  { value: "reopen", button: "Reopen", label: "Reopened" },
] as const;
export type ConceptAction = (typeof CONCEPT_ACTIONS)[number]["value"];

/** The description, files, and private details can change only while the product is being defined. */
export const DETAIL_STATUSES: ConceptStatus[] = ["draft", "inDiscovery"];
/** Factory questions and sample results are recorded while the factory has it. */
export const PROGRESS_STATUSES: ConceptStatus[] = ["withFactory"];

/** The factory's currency first. */
export const QUOTE_CURRENCIES = ["USD", "CNY", "EUR", "HKD", "GBP"];

export const statusLabel = (status: string) => CONCEPT_STATUSES.find(({ value }) => value === status)?.label ?? status;

/** How a file is to be read by the factory. */
export const STANDINGS = [
  { label: "Illustrative", value: "illustrative" },
  { label: "Approved look", value: "approved" },
] as const;

/** "AI-generated, illustrative", in the admin and in the PDF. */
export function fileLabel(standing: string | null | undefined, aiGenerated: boolean | null | undefined): string {
  const label = STANDINGS.find(({ value }) => value === standing)?.label ?? "Illustrative";
  return aiGenerated ? `AI-generated, ${label.toLowerCase()}` : label;
}
