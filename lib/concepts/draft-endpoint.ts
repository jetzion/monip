import type { Endpoint } from "payload";

import { usesConcepts } from "../../access/roles";
import { refusal } from "../expenses/hooks";
import { lockUntilSaved } from "../expenses/lock";
import { inTransaction } from "../expenses/transaction";
import { askSpec, specMessages } from "./ask";
import { instructionsFor } from "./instructions";
import { CHANGED, limitCalls, openConcept, saveConcept } from "./open";
import { blockingCount } from "./record";

/** POST /api/product-concepts/:id/draft: the AI writes the specification from the record; staff can then edit it. */
export const draftEndpoint: Endpoint = {
  path: "/:id/draft",
  method: "post",
  handler: async (req) => {
    if (!usesConcepts(req)) throw refusal("You are not allowed to do this.", 403);
    const id = Number(req.routeParams?.id);
    const concept = await openConcept(id, req);
    if (concept.conversation?.at(-1)?.from !== "ai") throw refusal("Ask the AI to review the concept first.", 400);
    if (blockingCount(concept.openItems)) throw refusal("Resolve the blocking items first.", 400);
    limitCalls(req);

    const spec = await askSpec(await instructionsFor("specification", req), await specMessages(concept, req));
    if (!spec) throw refusal("The AI product manager could not draft the specification just now. Try again in a minute.", 503);

    await inTransaction(req, async () => {
      await lockUntilSaved(`concept-${id}`, req);
      // Drafted from what is no longer there, or over someone's edit.
      if ((await openConcept(id, req)).updatedAt !== concept.updatedAt) throw refusal(CHANGED, 409);
      await saveConcept(id, { spec, specIsCurrent: true }, req);
    });
    return Response.json({ ok: true });
  },
};
