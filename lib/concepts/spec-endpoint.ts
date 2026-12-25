import type { Endpoint, PayloadRequest, Where } from "payload";

import { usesConcepts } from "../../access/roles";
import { download } from "../expenses/export-endpoints";
import { refusal } from "../expenses/hooks";
import { privateFileBytes } from "../receipts/file";
import { IMAGE_TYPES, toJpeg } from "./image";
import { snapshotOf, specFilename, type SpecSnapshot } from "./spec";
import { type Approval, type SpecFile, specPdf } from "./spec-pdf";

async function specFiles(spec: SpecSnapshot, req: PayloadRequest): Promise<SpecFile[]> {
  const files: SpecFile[] = [];
  // One at a time: large pictures opened together would need a lot of memory.
  for (const { file, number, note, standing, aiGenerated } of spec.files ?? []) {
    if (typeof file !== "object") continue;
    const shown = { number, note, standing, aiGenerated, kind: file.filename?.split(".").pop()?.toUpperCase() ?? "Unknown" };
    if (!IMAGE_TYPES.includes(file.mimeType ?? "")) files.push(shown);
    else {
      // One damaged picture must not stop the document; it says so instead.
      const image = await privateFileBytes("concept-files", file, req).then(toJpeg).catch(() => null);
      files.push(image ? { ...shown, image } : { ...shown, isMissing: true });
    }
  }
  return files;
}

/** The approved specification of a revision, or the current draft. */
async function load(id: number, revision: number | null, req: PayloadRequest): Promise<{ spec: SpecSnapshot; approval: Approval | null }> {
  const mine = { req, user: req.user, overrideAccess: false, depth: 1 } as const;
  if (revision === null) {
    const spec = snapshotOf(await req.payload.findByID({ collection: "product-concepts", id, ...mine }));
    if (!spec.sections?.length) throw refusal("There is no specification yet.", 404);
    return { spec, approval: null };
  }
  const where: Where = { and: [{ concept: { equals: id } }, { revision: { equals: revision } }] };
  const { docs } = await req.payload.find({ collection: "concept-revisions", where, limit: 1, ...mine });
  if (!docs[0]) throw refusal("That revision is not approved.", 404);
  return { spec: docs[0], approval: { by: docs[0].approvedByName, at: docs[0].approvedAt } };
}

/** GET /api/product-concepts/:id/specification?revision=1&cost=1: an approved revision as a PDF, or without one the draft. */
export const specEndpoint: Endpoint = {
  path: "/:id/specification",
  method: "get",
  handler: async (req) => {
    if (!usesConcepts(req)) throw refusal("You are not allowed to do this.", 403);
    const params = new URL(req.url!).searchParams;
    const revision = params.get("revision");
    const { spec, approval } = await load(Number(req.routeParams?.id), revision ? Number(revision) : null, req);
    const bytes = await specPdf({ spec, files: await specFiles(spec, req), approval, includeCost: params.get("cost") === "1" });
    return download(new Uint8Array(bytes), "application/pdf", specFilename(spec, Boolean(approval)));
  },
};
