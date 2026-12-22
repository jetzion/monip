import { networkInterfaces } from "node:os";

import { addDataAndFileToRequest, createLocalReq, type Endpoint, type PayloadRequest } from "payload";
import QRCode from "qrcode";

import { claimsExpenses, isAdminUser } from "../../access/roles";
import { createRateLimiter } from "../chat/rate-limit";
import { readReceipt } from "../receipts/read";
import { siteUrl } from "../site";
import { idOf, refusal } from "./hooks";
import { changeLines } from "./lines";
import { EDITABLE_STATUSES } from "./options";
import { readScanToken, SCAN_MINUTES, scanToken } from "./scan-token";
import { lineData, lineFromReading } from "./view";

/** Receipts one report can take from phones in a while; far above a real trip. */
const allow = createRateLimiter({ limit: 60, windowMs: SCAN_MINUTES * 60_000 });

/** The site's address as a phone reaches it: in development, this computer's address on the local network. */
function phoneOrigin(): string {
  const url = new URL(siteUrl());
  if (process.env.NODE_ENV !== "production" && url.hostname === "localhost") {
    const local = Object.values(networkInterfaces()).flat().find((address) => address?.family === "IPv4" && !address.internal);
    if (local) url.hostname = local.address;
  }
  return url.origin;
}

/** The report, when this person can still add expenses to it. */
async function openReport(id: number, req: PayloadRequest) {
  const report = await req.payload.findByID({ collection: "expense-reports", id, depth: 0, req, user: req.user, overrideAccess: false });
  const mayEdit = isAdminUser(req) || idOf(report.claimant) === req.user?.id;
  if (!claimsExpenses(req) || !mayEdit) throw refusal("You cannot add receipts to this report.", 403);
  if (!EDITABLE_STATUSES.includes(report.status)) throw refusal("This report can no longer be changed.", 400);
  return report;
}

/** POST /api/expense-reports/:id/scan-link: a QR code that lets a phone add receipts to this report. */
export const scanLinkEndpoint: Endpoint = {
  path: "/:id/scan-link",
  method: "post",
  handler: async (req) => {
    if (!claimsExpenses(req) || !req.user) throw refusal("You are not allowed to do this.", 403);
    const report = await openReport(Number(req.routeParams?.id), req);
    // After the "#", so the token never reaches server logs.
    const url = `${phoneOrigin()}/scan#${scanToken(req.user.id, report.id, new Date())}`;
    return Response.json({ url, svg: await QRCode.toString(url, { type: "svg", margin: 2 }), minutes: SCAN_MINUTES });
  },
};

/** The request as the person who showed the QR code; refused when the code or their account no longer works. */
async function scanRequest(req: PayloadRequest) {
  const scan = readScanToken(req.headers.get("x-scan-token"), new Date());
  if (!scan) throw refusal("This code has expired. Show a new one on the computer.", 401);
  const user = await req.payload.findByID({ collection: "users", id: scan.user, depth: 0, disableErrors: true });
  if (!user || user.active === false) throw refusal("This account is turned off.", 403);
  const as = await createLocalReq({ user: { ...user, collection: "users" } }, req.payload);
  return { as, report: await openReport(scan.report, as) };
}

/** GET /api/receipts/scan: which report the phone's code is for. */
const scanInfoEndpoint: Endpoint = {
  path: "/scan",
  method: "get",
  handler: async (req) => {
    const { report } = await scanRequest(req);
    return Response.json({ number: report.number });
  },
};

/** POST /api/receipts/scan (a file): saves the receipt and adds it as an expense, read by AI when it can be. */
const scanUploadEndpoint: Endpoint = {
  path: "/scan",
  method: "post",
  handler: async (req) => {
    const { as, report } = await scanRequest(req);
    if (!allow(String(report.id))) throw refusal("Too many receipts at once. Wait a few minutes and try again.", 429);
    await addDataAndFileToRequest(req);
    if (!req.file) throw refusal("Send a photo or PDF.", 400);
    const receipt = await as.payload.create({ collection: "receipts", data: { reportStatus: "draft" }, file: req.file, depth: 0, req: as, user: as.user, overrideAccess: false });
    try {
      const reading = await readReceipt(receipt, as).catch(() => null);
      const line = { ...lineData(lineFromReading(reading)), receipts: [receipt.id], needsCheck: reading !== null };
      await changeLines(as, report.id, (lines) => [...lines, line as (typeof lines)[number]]);
      return Response.json({ reading: reading && { merchant: reading.merchant, amount: reading.amount, currency: reading.currency } }, { status: 201 });
    } catch (error) {
      await as.payload.delete({ collection: "receipts", id: receipt.id });
      throw error;
    }
  },
};

export const scanEndpoints = [scanInfoEndpoint, scanUploadEndpoint];
