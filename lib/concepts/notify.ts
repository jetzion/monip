import type { Payload } from "payload";

import type { ProductConcept } from "../../payload-types";
import { idOf } from "../expenses/hooks";
import { emailStaff } from "../expenses/notify";
import { siteUrl } from "../site";
import { publicName } from "./brief";
import type { ConceptAction } from "./options";

const SUBMITTER_TEXT: Partial<Record<ConceptAction, [subject: string, text: string]>> = {
  approve: ["Approved", "was approved. Its specification can be downloaded and sent to the factory."],
  return: ["Changes needed", "was returned for changes. Open it to see what is needed."],
};

/** Emails who a step concerns, after it is saved. Only the concept's name and a link: no costs, customers, factories, or comments. */
export async function notifyConcept(payload: Payload, action: ConceptAction, concept: ProductConcept, actor: number): Promise<void> {
  const name = publicName(concept);
  const link = `${siteUrl()}/admin/collections/product-concepts/${concept.id}`;
  const email = (subject: string, text: string) => ({ subject: `${subject}: ${name}`, text: [`The product concept "${name}" ${text}`, "", `Open it: ${link}`, "", "MONIP Group"].join("\n") });

  if (action === "request-approval") {
    const { docs } = await payload.find({
      collection: "users",
      where: { and: [{ role: { equals: "admin" } }, { active: { not_equals: false } }, { id: { not_equals: actor } }] },
      select: { email: true },
      pagination: false,
      depth: 0,
    });
    return emailStaff(payload, docs.map((admin) => admin.email), email("Product concept to approve", "is waiting for an admin's approval."));
  }
  const said = SUBMITTER_TEXT[action];
  const submitterId = idOf(concept.submitter);
  if (!said || !submitterId || submitterId === actor) return;
  const submitter = await payload.findByID({ collection: "users", id: submitterId, depth: 0, disableErrors: true });
  if (submitter && submitter.active !== false) await emailStaff(payload, [submitter.email], email(...said));
}
