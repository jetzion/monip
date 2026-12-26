import { randomBytes } from "node:crypto";
import path from "node:path";

import { resolveSignedURLKey, verifyClientUploadReceiptForFileKey } from "@payloadcms/plugin-cloud-storage/utilities";
import { issueSignedToken } from "@vercel/blob";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import type { PayloadRequest } from "payload";
import { assertClientUploadAccess } from "payload/internal";

import { refusal } from "../expenses/hooks";
import { privateCredentials } from "../receipts/private-blob";
import { MAX_FILE_MB, storedType, WRONG_TYPE } from "./files";

/** Collections whose files go straight from the browser to the private store, and their folder in it. */
export const DIRECT_UPLOADS = { "concept-files": { prefix: "concept-files" }, "concept-quotes": { prefix: "concept-quotes" } };
type Slug = keyof typeof DIRECT_UPLOADS;

const LINK_LIFETIME_MS = 10 * 60 * 1000;

/** Refuses anyone who cannot add files here, and files of other kinds. */
async function check(collectionSlug: unknown, filename: unknown, req: PayloadRequest): Promise<{ slug: Slug; name: string; type: string }> {
  if (typeof collectionSlug !== "string" || !Object.hasOwn(DIRECT_UPLOADS, collectionSlug) || typeof filename !== "string") throw refusal("Invalid upload.", 400);
  const slug = collectionSlug as Slug;
  await assertClientUploadAccess({ collectionSlug: slug, req });
  const type = storedType(filename);
  if (!type) throw refusal(WRONG_TYPE, 400);
  return { slug, name: filename, type };
}

/** Where the file goes, with a signed receipt that only this person can use, for this file. */
async function reserve(body: { collectionSlug?: unknown; filename?: unknown }, req: PayloadRequest) {
  const { slug, name, type } = await check(body.collectionSlug, body.filename, req);
  const { name: base, ext } = path.parse(name);
  const place = await resolveSignedURLKey({ collectionPrefix: DIRECT_UPLOADS[slug].prefix, collectionSlug: slug, filename: `${base}-${randomBytes(4).toString("hex")}${ext}`, req });
  return { clientUploadContext: place.clientUploadContext, filename: place.sanitizedFilename, pathname: place.storageFilePath, contentType: type };
}

/** A link that stores one file of one type at the reserved place, for a few minutes. */
async function signedToken(pathname: string, clientPayload: string | null, storeId: string, req: PayloadRequest) {
  const { collectionSlug, signedReceipt } = JSON.parse(clientPayload ?? "{}") as { collectionSlug?: unknown; signedReceipt?: unknown };
  const { slug, type } = await check(collectionSlug, path.basename(pathname), req);
  if (typeof signedReceipt !== "string") throw refusal("Invalid upload.", 400);
  verifyClientUploadReceiptForFileKey({ collectionPrefix: DIRECT_UPLOADS[slug].prefix, collectionSlug: slug, expectedFileKey: pathname, req, signedReceipt });
  const limits = { allowedContentTypes: [type], maximumSizeInBytes: MAX_FILE_MB * 1024 * 1024, validUntil: Date.now() + LINK_LIFETIME_MS };
  return {
    token: await issueSignedToken({ ...(await privateCredentials(storeId)), pathname, operations: ["put"], ...limits }),
    urlOptions: { ...limits, addRandomSuffix: false, allowOverwrite: false },
  };
}

/**
 * POST /api/private-upload: Vercel passes on at most 4.5 MB, so larger files cannot go through the
 * app. The browser first asks for a place, then for a link to store the file there. Payload reads
 * the stored file and checks its content when the document is saved.
 */
export const uploadEndpoint = (storeId: string) => async (req: PayloadRequest) => {
  const body = ((await req.json?.().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (body.type === undefined) return Response.json(await reserve(body, req));
  if (body.type !== "blob.generate-presigned-url") throw refusal("Invalid upload.", 400);
  const result = await handleUploadPresigned({
    body: body as unknown as HandleUploadPresignedBody,
    request: req as unknown as Request,
    getSignedToken: (pathname, clientPayload) => signedToken(pathname, clientPayload, storeId, req),
  });
  return Response.json(result);
};
