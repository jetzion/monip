import { createHmac, timingSafeEqual } from "node:crypto";

/** How long a QR code works. */
export const SCAN_MINUTES = 30;

export type Scan = { user: number; report: number; expires: number };

const secret = () => {
  if (!process.env.PAYLOAD_SECRET) throw new Error("PAYLOAD_SECRET is not set.");
  return process.env.PAYLOAD_SECRET;
};
// Named, so this signature is never valid for anything else signed with the same secret.
const sign = (body: string) => createHmac("sha256", secret()).update(`receipt-scan:${body}`).digest();

/** A signed link token: it only lets a phone add receipts to this person's report, until it expires. */
export function scanToken(user: number, report: number, now: Date): string {
  const body = `${user}.${report}.${now.getTime() + SCAN_MINUTES * 60_000}`;
  return `${body}.${sign(body).toString("base64url")}`;
}

/** The scan a token allows; null when it is changed or expired. */
export function readScanToken(token: string | null, now: Date): Scan | null {
  const [, body, signature] = token?.match(/^(\d{1,10}\.\d{1,10}\.\d{1,15})\.([\w-]{43})$/) ?? [];
  if (!body || !timingSafeEqual(Buffer.from(signature, "base64url"), sign(body))) return null;
  const [user, report, expires] = body.split(".").map(Number);
  return expires > now.getTime() ? { user, report, expires } : null;
}
