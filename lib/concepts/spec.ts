import type { ConceptRevision, ProductConcept } from "../../payload-types";
import { idOf } from "../expenses/hooks";
import { publicName, withoutNames } from "./brief";

export const STANDINGS = [
  { label: "Illustrative", value: "illustrative" },
  { label: "Approved look", value: "approved" },
] as const;

export const MAX_SECTIONS = 30;
export const MAX_SECTION = 10_000;
export const MAX_NOTE = 5000;

export type SpecDraft = { changes: string; sections: { title: string; text: string }[]; readiness: string };
/** What an approval keeps, and what the PDF shows. */
export type SpecSnapshot = Pick<ConceptRevision, "name" | "revision" | "changes" | "sections" | "readiness" | "targetCost" | "files">;

const words = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** The AI's draft, checked; null when it cannot be used. */
export function parseSpec(reply: string): SpecDraft | null {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(reply) as Record<string, unknown>;
  } catch {
    return null;
  }
  const rows = Array.isArray(data?.sections) ? (data.sections as Record<string, unknown>[]) : [];
  const sections = rows
    .slice(0, MAX_SECTIONS)
    .map((row) => ({ title: words(row?.title, 200), text: words(row?.text, MAX_SECTION) }))
    .filter(({ title, text }) => title && text);
  return sections.length ? { changes: words(data.changes, MAX_NOTE), sections, readiness: words(data.readiness, MAX_NOTE) } : null;
}

/** The specification as a factory may see it: without the customer's and factory's names, or files left out of it. */
export function snapshotOf(concept: ProductConcept): SpecSnapshot {
  const clean = (text: string | null | undefined) => (text ? withoutNames(text, concept).replace(/\[(customer|factory)\]/g, "the $1") : null);
  return {
    name: publicName(concept),
    revision: concept.revision,
    changes: concept.revision > 1 ? clean(concept.spec?.changes) : null,
    sections: (concept.spec?.sections ?? []).map(({ title, text }) => ({ title: clean(title)!, text: clean(text)! })),
    readiness: clean(concept.spec?.readiness),
    targetCost: concept.targetCost,
    // Numbered as the AI saw them: its text says "File 2".
    files: (concept.files ?? []).flatMap(({ file, note, standing, inSpec }, index) =>
      inSpec === false ? [] : [{ file, number: index + 1, note: clean(note), standing: standing ?? "illustrative" }],
    ),
  };
}

type Details = Pick<ProductConcept, "name" | "description" | "files" | "decisions" | "openItems">;
const comparable = (concept: Partial<Details>, key: keyof Details): string => {
  if (key === "files") return JSON.stringify((concept.files ?? []).map(({ file, note, standing, inSpec }) => [idOf(file), note ?? "", standing ?? "illustrative", inSpec !== false]));
  if (key === "decisions") return JSON.stringify((concept.decisions ?? []).map(({ kind, text }) => [kind, text]));
  if (key === "openItems") return JSON.stringify((concept.openItems ?? []).map(({ text, blocking, askedOf }) => [text, Boolean(blocking), askedOf]));
  return concept[key] ?? "";
};

/** Whether an edit changes what the specification was drafted from. */
export const outdatesSpec = (data: Partial<Details>, before: Details) =>
  (["name", "description", "files", "decisions", "openItems"] as const).some((key) => data[key] !== undefined && comparable(data, key) !== comparable(before, key));

/** Why approval cannot be asked for yet, or null. */
export function notReady(concept: Pick<ProductConcept, "openItems" | "spec" | "specIsCurrent">): string | null {
  const blocking = (concept.openItems ?? []).filter((item) => item.blocking).length;
  if (blocking) return `${blocking === 1 ? "1 blocking item is" : `${blocking} blocking items are`} still open. Resolve them first.`;
  if (!concept.spec?.sections?.length) return "Draft the specification first.";
  if (!concept.specIsCurrent) return "The concept changed after the specification was drafted. Draft it again first.";
  return null;
}

/** "specification-e2e-bottle-r1.pdf"; the name is already without the customer's. */
export function specFilename({ name, revision }: Pick<SpecSnapshot, "name" | "revision">, isApproved: boolean) {
  const slug = name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  return ["specification", slug, `r${revision}`, !isApproved && "draft"].filter(Boolean).join("-") + ".pdf";
}
