import { PDFDocument } from "@cantoo/pdf-lib";
import type { PayloadRequest } from "payload";
import sharp from "sharp";

import type { ExpenseReport, Receipt } from "../../payload-types";
import { receiptBytes } from "../receipts/file";
import { expenseReportPdf, type ReceiptPage } from "./report-pdf";
import { amountLabel, dayLabel, lineForm, lineName } from "./view";

/** Legible on paper, and small enough for a report with many receipts. */
const MAX_SIDE = 1600;
const NOT_INCLUDED = "This file could not be included. Open it from the report in the admin.";

type Loaded = Pick<ReceiptPage, "image" | "note"> & { pdf?: PDFDocument };

async function load(receipt: Receipt | number, req: PayloadRequest): Promise<Loaded> {
  if (typeof receipt === "number") return { note: NOT_INCLUDED };
  try {
    const bytes = await receiptBytes(receipt, req);
    if (receipt.mimeType === "application/pdf") return { pdf: await PDFDocument.load(bytes), note: "The pages of this PDF follow." };
    return { image: await sharp(bytes).rotate().resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true }).flatten({ background: "white" }).jpeg({ quality: 75 }).toBuffer() };
  } catch (error) {
    // One damaged or locked file must not stop the rest of the record.
    req.payload.logger.warn({ msg: "Receipt left out of a report PDF", receipt: receipt.id, reason: error instanceof Error ? error.message : "unknown" });
    return { note: NOT_INCLUDED };
  }
}

/** The report with every receipt as one PDF; PDF receipts' own pages follow their cover page. */
export async function reportFile(report: ExpenseReport, req: PayloadRequest, now: Date): Promise<Uint8Array> {
  const numbers = new Map<string, number[]>();
  const files: { page: ReceiptPage; pdf?: PDFDocument }[] = [];
  // One at a time: large photos opened together would need a lot of memory.
  for (const line of report.lines ?? []) {
    for (const receipt of line.receipts ?? []) {
      const { pdf, ...page } = await load(receipt, req);
      const number = files.length + 1;
      const about = [lineName(line), dayLabel(line.date), amountLabel(lineForm(line))].filter(Boolean).join(", ");
      files.push({ page: { number, line: about, ...page }, pdf });
      numbers.set(line.id!, [...(numbers.get(line.id!) ?? []), number]);
    }
  }

  const generated = `${now.toISOString().slice(0, 16).replace("T", " ")} UTC`;
  const bytes = await expenseReportPdf(report, numbers, files.map(({ page }) => page), generated);
  if (!files.some(({ pdf }) => pdf)) return new Uint8Array(bytes);

  const whole = await PDFDocument.load(bytes);
  const firstReceipt = whole.getPageCount() - files.length;
  // From the last, so earlier positions stay right.
  for (const [index, { pdf }] of [...files.entries()].reverse()) {
    if (!pdf) continue;
    const pages = await whole.copyPages(pdf, pdf.getPageIndices());
    pages.forEach((page, offset) => whole.insertPage(firstReceipt + index + 1 + offset, page));
  }
  return whole.save();
}
