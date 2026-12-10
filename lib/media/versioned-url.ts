import type { CollectionAfterReadHook } from "payload";

/**
 * Adds the stored file's folder (`_objectKey`) to its URL as `?v=`. File URLs are
 * built from the file name alone and cached for an hour, so without it a new image
 * with an old image's name kept showing the old one. Reads that do not select
 * `_objectKey` keep the plain URL.
 */
export const versionMediaUrl: CollectionAfterReadHook = ({ doc }) => {
  if (typeof doc?.url === "string" && typeof doc._objectKey === "string" && doc._objectKey && !doc.url.includes("?")) {
    doc.url = `${doc.url}?v=${encodeURIComponent(doc._objectKey)}`;
  }
  return doc;
};
