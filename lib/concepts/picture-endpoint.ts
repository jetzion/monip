import type { Endpoint, PayloadRequest } from "payload";

import { usesConcepts } from "../../access/roles";
import type { ProductConcept } from "../../payload-types";
import { createRateLimiter } from "../chat/rate-limit";
import type { ContentPart } from "../chat/openrouter";
import { refusal } from "../expenses/hooks";
import { lockUntilSaved } from "../expenses/lock";
import { inTransaction } from "../expenses/transaction";
import { imagePart, publicName, withoutNames } from "./brief";
import { drawPicture } from "./draw";
import { MAX_FILES } from "./files";
import { IMAGE_TYPES, toJpeg } from "./image";
import { openConcept, saveConcept } from "./open";

const MAX_REQUEST = 1000;
const MAX_REFERENCES = 4;
/** Each picture costs far more than an answer. */
const allow = createRateLimiter({ limit: 10, windowMs: 60 * 60 * 1000 });

/** What the image model is asked for: the request, and what is agreed so far. Never names or costs. */
export function picturePrompt(concept: ProductConcept, description: string): string {
  const agreed = (concept.decisions ?? []).filter(({ kind }) => kind === "decision").map(({ text }) => `- ${text}`);
  return withoutNames(
    [
      `Create one clear concept picture of a product for a manufacturer: ${publicName(concept)}.`,
      `What to show: ${description}`,
      concept.description?.trim() && `About the product: ${concept.description.trim()}`,
      agreed.length && `Agreed so far:\n${agreed.join("\n")}`,
      "Follow the attached reference pictures, if any, except where the points above differ. Plain light background, no people. Do not add dimensions, labels, captions, certification marks, or brand names that are not asked for.",
    ]
      .filter(Boolean)
      .join("\n\n"),
    concept,
  );
}

async function references(concept: ProductConcept, req: PayloadRequest): Promise<ContentPart[]> {
  const parts: ContentPart[] = [];
  for (const { file } of concept.files ?? []) {
    if (parts.length === MAX_REFERENCES) break;
    if (typeof file !== "object" || !IMAGE_TYPES.includes(file.mimeType ?? "")) continue;
    const part = await imagePart(file, req).catch(() => null);
    if (part) parts.push(part);
  }
  return parts;
}

const refuseFull = ({ files }: ProductConcept) => {
  if ((files ?? []).length >= MAX_FILES) throw refusal(`A concept can have ${MAX_FILES} files. Remove one first.`, 400);
};

/** POST /api/product-concepts/:id/picture { description }: draws a concept picture and adds it to the files, labeled as made by AI. */
export const pictureEndpoint: Endpoint = {
  path: "/:id/picture",
  method: "post",
  handler: async (req) => {
    if (!usesConcepts(req)) throw refusal("You are not allowed to do this.", 403);
    const id = Number(req.routeParams?.id);
    const body = ((await req.json?.().catch(() => null)) ?? {}) as { description?: unknown };
    const description = typeof body.description === "string" ? body.description.trim() : "";
    if (!description) throw refusal("Say what the picture should show.", 400);
    if (description.length > MAX_REQUEST) throw refusal(`Keep this to ${MAX_REQUEST} characters or fewer.`, 400);
    const concept = await openConcept(id, req);
    refuseFull(concept);
    if (!allow(String(req.user!.id))) throw refusal("You can create 10 pictures an hour. Try again later.", 429);

    const drawn = await drawPicture(picturePrompt(concept, description), await references(concept, req));
    const picture = drawn && (await toJpeg(drawn).catch(() => null));
    if (!picture) throw refusal("The picture could not be created just now. Try again in a minute, or describe it differently.", 503);

    await inTransaction(req, async () => {
      await lockUntilSaved(`concept-${id}`, req);
      const now = await openConcept(id, req);
      refuseFull(now);
      const file = await req.payload.create({
        collection: "concept-files",
        data: { aiGenerated: true },
        file: { name: "ai-picture.jpg", data: picture, mimetype: "image/jpeg", size: picture.length },
        req,
      });
      const row = { file: file.id, note: description.slice(0, 300), standing: "illustrative" as const, inSpec: true, aiGenerated: true };
      await saveConcept(id, { files: [...(now.files ?? []), row], specIsCurrent: false }, req);
    });
    return Response.json({ ok: true });
  },
};
