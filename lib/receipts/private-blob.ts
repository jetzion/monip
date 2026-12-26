import type { Adapter } from "@payloadcms/plugin-cloud-storage/types";
import { getStorageFilePath } from "@payloadcms/plugin-cloud-storage/utilities";
import { del, get, put } from "@vercel/blob";
import { getVercelOidcToken } from "@vercel/oidc";

/** Keeps receipts out of browser and CDN caches. */
export const PRIVATE_CACHE_CONTROL = "private, no-store";

/** Files a browser shows; anything else (such as an SVG, which can hold scripts) is only downloaded. */
const SHOWN = /^(image\/(jpeg|png|webp)|application\/pdf)\b/;

/** Headers for a private file, from its Content-Type. */
export function privateFileHeaders(headers: Headers): Headers {
  headers.set("Cache-Control", PRIVATE_CACHE_CONTROL);
  headers.set("X-Content-Type-Options", "nosniff");
  if (!SHOWN.test(headers.get("Content-Type") ?? "")) headers.set("Content-Disposition", "attachment");
  return headers;
}

/** The store and its short-lived credential, never the public store's token. */
export const privateCredentials = async (storeId: string) => ({ storeId, oidcToken: await getVercelOidcToken() });

/**
 * Stores uploads in a private Vercel Blob store; Payload's own adapter supports only
 * public ones. Files have no public address: they are read back only through Payload's
 * file route, which checks the collection's read access first.
 *
 * The store and its short-lived credential are always passed explicitly. Without them
 * the SDK would fall back to BLOB_READ_WRITE_TOKEN, the public Media store.
 */
export function privateBlobAdapter(storeId: string): Adapter {
  const credentials = () => privateCredentials(storeId);

  return ({ collection, prefix = "" }) => ({
    name: "vercel-blob-private",
    // A file the browser stored itself is accepted only with our signed receipt for it.
    requiresClientUploadReceipt: true,
    async handleUpload({ file, storageFilePath }) {
      await put(storageFilePath, file.buffer, {
        ...(await credentials()),
        access: "private",
        addRandomSuffix: false,
        contentType: file.mimeType,
      });
    },
    async handleDelete({ storageFilePath }) {
      await del(storageFilePath, await credentials());
    },
    async staticHandler(req, { doc, headers: incoming, params: { clientUploadContext, filename } }) {
      const key = await getStorageFilePath({ clientUploadContext, collection, collectionPrefix: prefix, doc, filename, req });
      const file = await get(key, { ...(await credentials()), access: "private", useCache: false });
      if (file?.statusCode !== 200) return new Response(null, { status: 404 });
      const headers = new Headers(incoming);
      headers.set("Content-Type", file.blob.contentType);
      headers.set("Content-Length", String(file.blob.size));
      return new Response(file.stream, { headers: privateFileHeaders(headers) });
    },
  });
}
