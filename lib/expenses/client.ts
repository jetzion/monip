import { errorMessages } from "../training/form";
import type { ReceiptReading } from "../receipts/reading";
import { shrinkPhoto } from "./shrink-photo";
import { lineData, lineFromReading, type LineForm, type ReceiptView } from "./view";

const OFFLINE = "This could not be saved. Check your connection and try again.";
const REPORTS = "/api/expense-reports";

/** Calls the API; throws an Error with a message for the person. */
async function call<T>(path: string, method: string, body?: object | FormData, headers: Record<string, string> = {}): Promise<T> {
  const isForm = body instanceof FormData;
  const response = await fetch(path, {
    method,
    credentials: "include",
    headers: isForm || !body ? headers : { ...headers, "Content-Type": "application/json" },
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

export const saveLine = (id: number, line: LineForm) => call(`${REPORTS}/${id}/put-line`, "POST", { line: lineData(line) });
export const removeLine = (id: number, lineId: string) => call(`${REPORTS}/${id}/remove-line`, "POST", { id: lineId });

/** What AI reads from an uploaded receipt; null when it could not, so the person fills it in. */
export const readReceipt = (id: number) =>
  call<{ reading: ReceiptReading | null }>(`/api/receipts/${id}/read`, "POST").then(({ reading }) => reading, () => null);

/** Adds a receipt as an expense of its own; false when its details could not be read. */
export async function addReceiptExpense(id: number, file: File): Promise<boolean> {
  const receipt = await uploadReceipt(file);
  const reading = await readReceipt(receipt.id);
  const line = { ...lineData(lineFromReading(reading)), receipts: [receipt.id], needsCheck: reading !== null };
  await call(`${REPORTS}/${id}/put-line`, "POST", { line });
  return reading !== null;
}

export type ScanLink = { url: string; svg: string; minutes: number };
export const createScanLink = (id: number) => call<ScanLink>(`${REPORTS}/${id}/scan-link`, "POST");
export const reportVersion = async (id: number) => (await call<{ updatedAt: string }>(`${REPORTS}/${id}?depth=0&select[updatedAt]=true`, "GET")).updatedAt;

const withToken = (token: string) => ({ "x-scan-token": token });
export const scanInfo = (token: string) => call<{ number: string }>("/api/receipts/scan", "GET", undefined, withToken(token));

/** From the phone: sends one receipt to the report its code is for. */
export async function sendScan(token: string, file: File) {
  const form = new FormData();
  form.append("file", await shrinkPhoto(file));
  return call<{ reading: Pick<ReceiptReading, "merchant" | "amount" | "currency"> | null }>("/api/receipts/scan", "POST", form, withToken(token));
}
