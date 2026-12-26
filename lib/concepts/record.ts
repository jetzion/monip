import type { ProductConcept } from "../../payload-types";

export type Decision = NonNullable<ProductConcept["decisions"]>[number];
export type OpenItem = NonNullable<ProductConcept["openItems"]>[number];

export const DECISION_KINDS = [
  { label: "Decision", value: "decision" },
  { label: "Assumption", value: "assumption" },
  { label: "Recommendation", value: "recommendation" },
] as const;

export const ASKED_OF = [
  { label: "Salesperson", value: "salesperson" },
  { label: "Customer", value: "customer" },
  { label: "Supplier", value: "supplier" },
  { label: "Specialist", value: "specialist" },
] as const;

export type Reading = {
  reply: string;
  decisions: Pick<Decision, "kind" | "text">[];
  openItems: Pick<OpenItem, "text" | "blocking" | "askedOf">[];
  imageIdea: string;
  ready: boolean;
};

const MAX_ENTRIES = 80;
const MAX_ENTRY = 500;
const MAX_REPLY = 8000;

const words = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const rows = (value: unknown) => (Array.isArray(value) ? (value.slice(0, MAX_ENTRIES) as Record<string, unknown>[]) : []);
const oneOf = <T extends string>(options: readonly { value: T }[], value: unknown, otherwise: T) =>
  options.find((option) => option.value === value)?.value ?? otherwise;

/** The AI's answer, checked; null when it cannot be used. */
export function parseReading(reply: string): Reading | null {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(reply) as Record<string, unknown>;
  } catch {
    return null;
  }
  const said = words(data?.reply, MAX_REPLY);
  if (!said) return null;
  const openItems = rows(data.openItems)
    .map((row) => ({ text: words(row?.text, MAX_ENTRY), blocking: row?.blocking === true, askedOf: oneOf(ASKED_OF, row?.askedOf, "salesperson") }))
    .filter((row) => row.text);
  return {
    reply: said,
    decisions: rows(data.decisions)
      // What the AI does not label counts as assumed, never as agreed.
      .map((row) => ({ kind: oneOf(DECISION_KINDS, row?.kind, "assumption"), text: words(row?.text, MAX_ENTRY) }))
      .filter((row) => row.text),
    openItems,
    imageIdea: words(data.imageIdea, 1000),
    ready: data.ready === true && !openItems.some(({ blocking }) => blocking),
  };
}

/** The AI rewrites its own entries; those staff wrote or corrected stay as they are. */
export const mergeEntries = <T extends { byStaff?: boolean | null; text: string }>(current: T[] | null | undefined, fromAi: Omit<T, "id" | "byStaff">[]) => {
  const staff = (current ?? []).filter(({ byStaff }) => byStaff);
  const known = new Set(staff.map(({ text }) => text.toLowerCase()));
  return [...staff, ...fromAi.filter((entry) => !known.has((entry as unknown as T).text.toLowerCase())).map((entry) => ({ ...entry, byStaff: false }))] as T[];
};

/** Marks the entries a person added or changed. */
export function markStaffEdits<T extends { id?: string | null; byStaff?: boolean | null }>(rowsNow: T[] | null | undefined, before: T[] | null | undefined, fields: (keyof T)[]) {
  return rowsNow?.map((row) => {
    const old = before?.find(({ id }) => id && id === row.id);
    const isSame = old && fields.every((field) => (old[field] ?? null) === (row[field] ?? null));
    return { ...row, byStaff: isSame ? Boolean(old.byStaff) : true };
  });
}

export const blockingCount = (openItems: ProductConcept["openItems"]) => (openItems ?? []).filter(({ blocking }) => blocking).length;

/** Why approval cannot be asked for yet, or null. */
export function notReady(concept: Pick<ProductConcept, "openItems" | "spec" | "specIsCurrent">): string | null {
  const blocking = blockingCount(concept.openItems);
  if (blocking) return `${blocking === 1 ? "1 blocking item is" : `${blocking} blocking items are`} still open. Resolve them first.`;
  if (!concept.spec?.sections?.length) return "Draft the specification first.";
  if (!concept.specIsCurrent) return "The concept changed after the specification was drafted. Draft it again first.";
  return null;
}

/** Decisions first, then assumptions, then recommendations; each group in its own order. */
export const byKind = (decisions: Decision[] | null | undefined) => {
  const place = ({ kind }: Decision) => DECISION_KINDS.findIndex(({ value }) => value === kind);
  return decisions && [...decisions].sort((a, b) => place(a) - place(b));
};
