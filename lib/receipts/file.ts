import { readFile } from "node:fs/promises";
import path from "node:path";

import type { PayloadRequest } from "payload";

import type { ConceptFile, Receipt } from "../../payload-types";

/** The stored file: from the private store, or the local folder in development (as Payload's file route does). */
export async function privateFileBytes(collection: "receipts" | "concept-files", doc: Receipt | ConceptFile, req: PayloadRequest): Promise<Buffer> {
  const { upload } = req.payload.collections[collection].config;
  const filename = doc.filename!;
  for (const handler of upload.handlers ?? []) {
    const response = await handler(req, { doc, params: { collection, filename } });
    if (response instanceof Response) {
      if (!response.ok) throw new Error(`Private file returned HTTP ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    }
  }
  return readFile(path.join(upload.staticDir || collection, path.basename(filename)));
}

export const receiptBytes = (receipt: Receipt, req: PayloadRequest) => privateFileBytes("receipts", receipt, req);
