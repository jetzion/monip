import { randomBytes } from "node:crypto";
import path from "node:path";

import { resolveSignedURLKey } from "@payloadcms/plugin-cloud-storage/utilities";
import { issueSignedToken, presignUrl } from "@vercel/blob";
import type { PayloadRequest } from "payload";
import { assertClientUploadAccess } from "payload/internal";

import { refusal } from "../expenses/hooks";
import { privateCredentials } from "../receipts/private-blob";
import { MAX_FILE_MB, storedType, TOO_LARGE, WRONG_TYPE } from "./files";

/** Collections whose files go straight from the browser to the private store, and their folder in it. */
export const DIRECT_UPLOADS = { "concept-files": { prefix: "concept-files" }, "concept-quotes": { prefix: "concept-quotes" } };

const LINK_LIFETIME_MS = 10 * 60 * 1000;
const MAX_BYTES = MAX_FILE_MB * 1024 * 1024;

/** A link that stores one new file of this type at this place, for a few minutes. */
async function uploadLink(pathname: string, contentType: string, storeId: string) {
  const limits = { allowedContentTypes: [contentType], maximumSizeInBytes: MAX_BYTES, validUntil: Date.now() + LINK_LIFETIME_MS };
  const token = await issueSignedToken({ ...(await privateCredentials(storeId)), pathname, operations: ["put"], ...limits });
  const { presignedUrl } = await presignUrl(token, { access: "private", operation: "put", pathname, ...limits, addRandomSuffix: false, allowOverwrite: false });
  return presignedUrl;
}

/**
 * POST /api/private-upload: Vercel passes on at most 4.5 MB, so larger files cannot go through the
 * app. The browser gets a link to store the file itself, and a signed receipt that only this person
 * can save it with. Payload reads the stored file and checks its content when the document is saved.
 */
export const uploadEndpoint = (storeId: string) => async (req: PayloadRequest) => {
  const { collectionSlug, filename, size } = ((await req.json?.().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (typeof collectionSlug !== "string" || !Object.hasOwn(DIRECT_UPLOADS, collectionSlug) || typeof filename !== "string") throw refusal("Invalid upload.", 400);
  const slug = collectionSlug as keyof typeof DIRECT_UPLOADS;
  await assertClientUploadAccess({ collectionSlug: slug, req });
  const contentType = storedType(filename);
  if (!contentType) throw refusal(WRONG_TYPE, 400);
  if (Number(size) > MAX_BYTES) throw refusal(TOO_LARGE, 400);

  const { name, ext } = path.parse(filename);
  const place = await resolveSignedURLKey({ collectionPrefix: DIRECT_UPLOADS[slug].prefix, collectionSlug: slug, filename: `${name}-${randomBytes(4).toString("hex")}${ext}`, req });
  return Response.json({
    clientUploadContext: place.clientUploadContext,
    contentType,
    filename: place.sanitizedFilename,
    url: await uploadLink(place.storageFilePath, contentType, storeId),
  });
};
