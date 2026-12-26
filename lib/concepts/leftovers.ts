import { getStorageFilePath } from "@payloadcms/plugin-cloud-storage/utilities";
import { del, list } from "@vercel/blob";
import type { Payload, PayloadRequest } from "payload";

import { privateCredentials } from "../receipts/private-blob";
import { DIRECT_UPLOADS } from "./upload-endpoint";

const DAY_MS = 24 * 60 * 60 * 1000;

type Collection = keyof typeof DIRECT_UPLOADS;

/** One spelling for a name with accents, however it was typed. */
const spelled = (name: string) => name.normalize("NFC");

/** Where the files of all saved records are, worked out as when a file is opened. */
async function savedFiles(payload: Payload, collection: Collection): Promise<Set<string>> {
  const { docs } = await payload.find({ collection, where: { filename: { exists: true } }, pagination: false, depth: 0, select: { filename: true, prefix: true, _objectKey: true } });
  const config = payload.collections[collection].config;
  const paths = docs.map(({ id, filename, prefix, _objectKey }) =>
    getStorageFilePath({
      collection: config,
      collectionPrefix: DIRECT_UPLOADS[collection].prefix,
      doc: { id, prefix: prefix ?? undefined, _objectKey: _objectKey ?? undefined },
      filename: filename!,
      // Used only to look up a record that is not given.
      req: {} as PayloadRequest,
    }),
  );
  return new Set((await Promise.all(paths)).map(spelled));
}

/** All files in a collection's folder of the private store. */
async function storedFiles(storeId: string, collection: Collection) {
  const blobs: Awaited<ReturnType<typeof list>>["blobs"] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ ...(await privateCredentials(storeId)), prefix: `${DIRECT_UPLOADS[collection].prefix}/`, cursor });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return blobs;
}

/**
 * Deletes files the browser stored but nobody saved: older than a day, with no record that names
 * them. Deletes nothing from a folder where a saved record's own file is not found, since names
 * cannot be trusted then (for example with another database). Returns how many it deleted.
 */
export async function deleteLeftovers(payload: Payload, storeId: string, now: Date): Promise<number> {
  let deleted = 0;
  for (const collection of Object.keys(DIRECT_UPLOADS) as Collection[]) {
    // Records first: a file saved in between is then only too new, never unknown.
    const saved = await savedFiles(payload, collection);
    const stored = await storedFiles(storeId, collection);
    const names = new Set(stored.map(({ pathname }) => spelled(pathname)));
    const missing = [...saved].filter((name) => !names.has(name)).length;
    if (missing) {
      payload.logger.error({ msg: "Upload cleanup skipped: saved files are missing from the store", collection, missing });
      continue;
    }
    const leftovers = stored.filter(({ pathname, uploadedAt }) => !saved.has(spelled(pathname)) && now.getTime() - uploadedAt.getTime() > DAY_MS);
    if (leftovers.length) await del(leftovers.map(({ pathname }) => pathname), await privateCredentials(storeId));
    deleted += leftovers.length;
  }
  return deleted;
}
