import type { Endpoint } from "payload";

import { claimsExpenses } from "../../access/roles";
import { exportRows, readExportParams } from "./export";
import { refusal } from "./hooks";
import { reportFile } from "./report-file";
import { expensesWorkbook } from "./workbook";

const CHUNK = 256 * 1024;

/** Sent in parts: Vercel limits a response sent whole to 4.5 MB, and receipts can come to more. */
function download(bytes: Uint8Array, type: string, filename: string) {
  let sent = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent >= bytes.length) return controller.close();
      controller.enqueue(bytes.slice(sent, sent + CHUNK));
      sent += CHUNK;
    },
  });
  return new Response(body, {
    headers: { "Content-Type": type, "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}

/** Both read as the signed-in person: nobody exports a report they cannot open. */
export const exportEndpoints: Endpoint[] = [
  {
    // GET /api/expense-reports/export?from=&to=&by=expense|paid: approved and paid expenses as Excel.
    path: "/export",
    method: "get",
    handler: async (req) => {
      if (!claimsExpenses(req)) throw refusal("You are not allowed to do this.", 403);
      const params = readExportParams(new URL(req.url!).searchParams);
      if ("error" in params) throw refusal(params.error, 400);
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
      const file = await expensesWorkbook(exportRows(docs, params));
      return download(file, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", `expenses-${params.from}-to-${params.to}.xlsx`);
    },
  },
  {
    // GET /api/expense-reports/:id/pdf: one report with its receipts.
    path: "/:id/pdf",
    method: "get",
    handler: async (req) => {
      if (!claimsExpenses(req)) throw refusal("You are not allowed to do this.", 403);
      const report = await req.payload.findByID({ collection: "expense-reports", id: Number(req.routeParams?.id), depth: 1, req, user: req.user, overrideAccess: false });
      return download(await reportFile(report, req, new Date()), "application/pdf", `${report.number}.pdf`);
    },
  },
];
