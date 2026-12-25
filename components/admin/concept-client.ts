import { errorMessages } from "@/lib/training/form";
import type { User } from "@/payload-types";

const FAILED = "This could not be saved. Check your connection and try again.";

/** Session storage key: the concept whose AI review starts when its page loads. */
export const ASK_AI = "concept-ask-ai";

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
