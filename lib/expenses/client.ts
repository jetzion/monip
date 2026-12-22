import { errorMessages } from "../training/form";
import type { ExpenseReport } from "../../payload-types";
import { shrinkPhoto } from "./shrink-photo";
import { lineData, putLine, type LineForm, type ReceiptView } from "./view";

const OFFLINE = "This could not be saved. Check your connection and try again.";
const REPORTS = "/api/expense-reports";

/** Calls the API; throws an Error with a message for the person. */
async function call<T>(path: string, method: string, body?: object | FormData): Promise<T> {
  const isForm = body instanceof FormData;
  const response = await fetch(path, {
    method,
    credentials: "include",
    headers: isForm || !body ? undefined : { "Content-Type": "application/json" },
    body: isForm ? body : body && JSON.stringify(body),
  }).catch(() => null);
  if (!response) throw new Error(OFFLINE);
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.errors?.length ? errorMessages(result).join(" ") : OFFLINE);
  return result as T;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : OFFLINE);

export const createReport = async (data: object) => (await call<{ doc: { id: number } }>(`${REPORTS}?depth=0`, "POST", data)).doc.id;
export const updateReport = (id: number, data: object) => call(`${REPORTS}/${id}?depth=0`, "PATCH", data);
export const deleteReport = (id: number) => call(`${REPORTS}/${id}`, "DELETE");
export const actOnReport = (id: number, action: string, data: object = {}) => call(`${REPORTS}/${id}/${action}`, "POST", data);

/** Uploads a receipt, making a large photo smaller first. */
export async function uploadReceipt(file: File): Promise<ReceiptView> {
  const form = new FormData();
  form.append("file", await shrinkPhoto(file));
  form.append("_payload", "{}");
  const { doc } = await call<{ doc: { id: number; url: string; filename: string; mimeType: string } }>("/api/receipts", "POST", form);
  return { id: doc.id, url: doc.url, name: doc.filename, isImage: doc.mimeType !== "application/pdf" };
}

/** A receipt no longer on any expense; one left behind does no harm, so a failure is ignored. */
export const deleteReceipt = (id: number) => call(`/api/receipts/${id}`, "DELETE").catch(() => null);

type SavedLine = ReturnType<typeof lineData>;

/** Changes the report's expenses as they are saved now, so expenses added on another device stay. */
async function changeLines(id: number, change: (lines: SavedLine[]) => SavedLine[]) {
  const report = await call<ExpenseReport>(`${REPORTS}/${id}?depth=0`, "GET");
  await updateReport(id, { lines: change((report.lines ?? []) as unknown as SavedLine[]) });
}

export const saveLine = (id: number, line: LineForm) => changeLines(id, (lines) => putLine(lines, lineData(line)));
export const removeLine = (id: number, lineId: string) => changeLines(id, (lines) => lines.filter((line) => line.id !== lineId));
