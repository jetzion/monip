import type { PayloadRequest } from "payload";

import { type ExportParams, type ExportRow, exportRows } from "./export";

/** Approved and paid expenses in the dates, from the reports the signed-in person can open. */
export async function loadExportRows(req: PayloadRequest, params: ExportParams): Promise<ExportRow[]> {
  const { docs } = await req.payload.find({
    collection: "expense-reports",
    where: { status: { in: params.by === "paid" ? ["paid"] : ["approved", "paid"] } },
    populate: { "training-sessions": { title: true }, receipts: { filename: true } },
    pagination: false,
    depth: 1,
    req,
    user: req.user,
    overrideAccess: false,
  });
  return exportRows(docs, params);
}
