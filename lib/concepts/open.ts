import type { PayloadRequest } from "payload";

import type { ProductConcept } from "../../payload-types";
import { createRateLimiter } from "../chat/rate-limit";
import { idOf, refusal } from "../expenses/hooks";
import { canWorkOn } from "./workflow";

export const CHANGED = "This concept changed in the meantime. Reload the page.";

const allow = createRateLimiter({ limit: 30, windowMs: 10 * 60 * 1000 });

/** The concept, if this person can work on it with the AI now. Files come with it. */
export async function openConcept(id: number, req: PayloadRequest): Promise<ProductConcept> {
  const concept = await req.payload.findByID({ collection: "product-concepts", id, depth: 1, req, overrideAccess: false });
  if (!canWorkOn(req.user!, idOf(concept.submitter) ?? null)) throw refusal("You are not allowed to do this.", 403);
  if (concept.status !== "inDiscovery") throw refusal("The AI works on a concept only while it is in discovery.", 400);
  return concept;
}

/** Each call to the AI costs money. */
export function limitCalls(req: PayloadRequest) {
  if (!allow(String(req.user!.id))) throw refusal("Too many messages in a short time. Wait a few minutes.", 429);
}

/** Saves what the AI's endpoints change; the lock must be held. */
export const saveConcept = (id: number, data: Partial<ProductConcept>, req: PayloadRequest) =>
  req.payload.update({ collection: "product-concepts", id, data, depth: 1, req, context: { conceptAction: "ai" } });
