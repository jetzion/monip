import { readFile } from "node:fs/promises";
import path from "node:path";

import type { PayloadRequest } from "payload";

import type { Receipt } from "../../payload-types";

/** The stored file: from the private store, or the local folder in development (as Payload's file route does). */
export async function receiptBytes(receipt: Receipt, req: PayloadRequest): Promise<Buffer> {
  const { upload } = req.payload.collections.receipts.config;
  const filename = receipt.filename!;
  for (const handler of upload.handlers ?? []) {
    const response = await handler(req, { doc: receipt, params: { collection: "receipts", filename } });
    if (response instanceof Response) {
      if (!response.ok) throw new Error(`Receipt file returned HTTP ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    }
  }
  return readFile(path.join(upload.staticDir || "receipts", path.basename(filename)));
}
