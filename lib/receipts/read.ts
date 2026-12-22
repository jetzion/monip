import { readFile } from "node:fs/promises";
import path from "node:path";

import type { Endpoint, PayloadRequest } from "payload";
import sharp from "sharp";

import { claimsExpenses } from "../../access/roles";
import type { Receipt } from "../../payload-types";
import { completeChat, type ContentPart } from "../chat/openrouter";
import { createRateLimiter } from "../chat/rate-limit";
import { siteUrl } from "../site";
import { isEmptyReading, parseReading, READING_SCHEMA, readingPrompt, type ReceiptReading } from "./reading";

/** Covers the model's reasoning and a long hotel bill. */
const MAX_TOKENS = 6000;
const TIMEOUT_MS = 60_000;
/** Small print stays legible on a long, narrow receipt. */
const MAX_SIDE = 2000;

const allow = createRateLimiter({ limit: 60, windowMs: 10 * 60 * 1000 });

/** The stored file: from the private store, or the local folder in development (as Payload's file route does). */
async function receiptBytes(receipt: Receipt, req: PayloadRequest): Promise<Buffer> {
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

async function contentPart(receipt: Receipt, req: PayloadRequest): Promise<ContentPart> {
  const bytes = await receiptBytes(receipt, req);
  if (receipt.mimeType === "application/pdf") {
    return { type: "file", file: { filename: "receipt.pdf", file_data: `data:application/pdf;base64,${bytes.toString("base64")}` } };
  }
  const jpeg = await sharp(bytes).resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  return { type: "image_url", image_url: { url: `data:image/jpeg;base64,${jpeg.toString("base64")}` } };
}

/**
 * What AI reads from the receipt; null when it cannot. Uses only OPENROUTER_MODEL, through
 * providers that keep nothing (completeChat), never the free models: receipts are private.
 */
export async function readReceipt(receipt: Receipt, req: PayloadRequest): Promise<ReceiptReading | null> {
  if (!allow(String(req.user?.id))) return null;
  const now = new Date();
  const completion = await completeChat({
    system: readingPrompt(now.toISOString().slice(0, 10)),
    messages: [{ role: "user", content: [await contentPart(receipt, req), { type: "text", text: "Read this receipt." }] }],
    siteUrl: siteUrl(),
    maxTokens: MAX_TOKENS,
    timeoutMs: TIMEOUT_MS,
    schema: { name: "receipt", schema: READING_SCHEMA },
  });
  const reading = completion.ok ? parseReading(completion.reply, now) : null;
  return reading && !isEmptyReading(reading) ? reading : null;
}

/** POST /api/receipts/:id/read: the receipt's details, for the person to check. Null when it could not be read. */
export const readReceiptEndpoint: Endpoint = {
  path: "/:id/read",
  method: "post",
  handler: async (req) => {
    if (!claimsExpenses(req)) return Response.json({ errors: [{ message: "You are not allowed to do this." }] }, { status: 403 });
    const receipt = await req.payload.findByID({ collection: "receipts", id: Number(req.routeParams?.id), depth: 0, req, user: req.user, overrideAccess: false });
    return Response.json({ reading: await readReceipt(receipt, req) });
  },
};
