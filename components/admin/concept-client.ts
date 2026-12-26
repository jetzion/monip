import type { ConceptTab } from "@/lib/concepts/tabs";
import { errorMessages } from "@/lib/training/form";
import type { User } from "@/payload-types";

const FAILED = "This could not be saved. Check your connection and try again.";

/** Session storage key: the concept whose AI review starts when its page loads. */
export const ASK_AI = "concept-ask-ai";

/** Session storage key: the concept and the tab to show when its page loads again. */
const NEXT_TAB = "concept-next-tab";

/** Shows a tab once the page has loaded again. */
export const showAfterReload = (id: number | string, tab: ConceptTab) => sessionStorage.setItem(NEXT_TAB, JSON.stringify([String(id), tab]));

/** The tab asked for before this page loaded, once. */
export function takeNextTab(id: number | string): ConceptTab | null {
  const [concept, tab] = JSON.parse(sessionStorage.getItem(NEXT_TAB) ?? "[]") as [string?, ConceptTab?];
  if (concept !== String(id)) return null;
  sessionStorage.removeItem(NEXT_TAB);
  return tab ?? null;
}

export const idOfUser = (value: number | User | null | undefined) => (typeof value === "object" ? (value?.id ?? null) : (value ?? null));

/** Calls one of a concept's endpoints; the message to show if it failed, or null. */
export async function postConcept(id: number | string, path: string, data: object): Promise<string | null> {
  const response = await fetch(`/api/product-concepts/${id}/${path}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  }).catch(() => null);
  if (response?.ok) return null;
  const result = await response?.json().catch(() => null);
  return result?.errors?.length ? errorMessages(result).join(" ") : FAILED;
}
