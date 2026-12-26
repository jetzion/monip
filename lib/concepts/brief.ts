import type { PayloadRequest } from "payload";

import type { ConceptFile, ProductConcept } from "../../payload-types";
import type { ContentPart, ModelMessage } from "../chat/openrouter";
import { privateFileBytes } from "../receipts/file";
import { IMAGE_TYPES, toJpeg } from "./image";

/** Files shown to the AI each time; more cost more and rarely add anything. */
const MAX_SHOWN = 12;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

const escaped = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Replaces a name or file name, in any case, but not as part of a longer word. */
const swap = (text: string, name: string, instead: string) =>
  text.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped(name)}(?![\\p{L}\\p{N}])`, "giu"), instead);

/** Takes the customer's and factory's names out of text that staff typed. */
export function withoutNames(text: string, { customerName, factoryName }: Pick<ProductConcept, "customerName" | "factoryName">): string {
  const hide = (value: string, name: string | null | undefined, instead: string) =>
    name && name.trim().length > 1 ? swap(value, name.trim(), instead) : value;
  return hide(hide(text, customerName, "[customer]"), factoryName, "[factory]");
}

/** Turns file names into "File 2", as the AI and the page call them: "logo-1a2b3c4d.png", or "logo.png" as it was before its upload. */
export function withFileNumbers(text: string, files: ProductConcept["files"]): string {
  const names = (files ?? []).map(({ file }) => (typeof file === "object" && file.filename) || "");
  const originals = names.map((name) => name.replace(/-[0-9a-f]{8}(?=\.[^.]+$)/, ""));
  const isOnly = (name: string) => originals.filter((other) => other.toLowerCase() === name.toLowerCase()).length === 1;
  return names.reduce((result, name, index) => {
    if (!name) return result;
    const stored = swap(result, name, `File ${index + 1}`);
    return isOnly(originals[index]) ? swap(stored, originals[index], `File ${index + 1}`) : stored;
  }, text);
}

/** Text as the AI may read it. File names first: they may hold a customer's name. */
export const forAi = (text: string, concept: ProductConcept) => withoutNames(withFileNumbers(text, concept.files), concept);

/** The concept's name for those outside MONIP: "Acme bag" becomes "bag". */
export const publicName = (concept: Pick<ProductConcept, "name" | "customerName" | "factoryName">) =>
  withoutNames(concept.name, concept).replace(/\[(customer|factory)\]/g, " ").replace(/\s+/g, " ").trim() || "Product";

const shown = ({ mimeType, filesize }: ConceptFile) => IMAGE_TYPES.includes(mimeType ?? "") || (mimeType === "application/pdf" && (filesize ?? 0) <= MAX_PDF_BYTES);

/** A picture for the AI. */
export async function imagePart(file: ConceptFile, req: PayloadRequest): Promise<ContentPart> {
  const jpeg = await toJpeg(await privateFileBytes("concept-files", file, req));
  return { type: "image_url", image_url: { url: `data:image/jpeg;base64,${jpeg.toString("base64")}` } };
}

async function filePart(file: ConceptFile, name: string, req: PayloadRequest): Promise<ContentPart> {
  if (file.mimeType !== "application/pdf") return imagePart(file, req);
  const bytes = await privateFileBytes("concept-files", file, req);
  return { type: "file", file: { filename: `${name}.pdf`, file_data: `data:application/pdf;base64,${bytes.toString("base64")}` } };
}

/** Each file with what staff say it shows, or that the AI cannot see it. File names are left out: they may name a customer. */
async function fileParts(concept: ProductConcept, req: PayloadRequest): Promise<ContentPart[]> {
  let count = 0;
  const parts: ContentPart[] = [];
  for (const [index, { file, note, standing, inSpec, aiGenerated }] of (concept.files ?? []).entries()) {
    if (typeof file !== "object") continue;
    const name = `File ${index + 1}`;
    const use = inSpec === false ? "left out of the specification" : standing === "approved" ? "approved look" : "illustrative";
    const about = `${name} (${aiGenerated ? "AI-generated, " : ""}${use})${note ? `, described as: ${forAi(note, concept)}` : ""}`;
    const part = shown(file) && count < MAX_SHOWN ? await filePart(file, name, req).catch(() => null) : null;
    if (part) {
      count += 1;
      parts.push({ type: "text", text: about }, part);
    } else {
      const kind = file.filename?.split(".").pop()?.toUpperCase() ?? "unknown";
      parts.push({ type: "text", text: `${about}. It is a ${kind} file that you cannot see: do not guess what it shows.` });
    }
  }
  return parts;
}

function recordText(concept: ProductConcept): string {
  const by = (byStaff: boolean | null | undefined) => (byStaff ? " (staff)" : "");
  const decisions = (concept.decisions ?? []).map(({ kind, text, byStaff }) => `- ${kind}${by(byStaff)}: ${text}`);
  const open = (concept.openItems ?? []).map(({ text, blocking, askedOf, byStaff }) => `- ${blocking ? "blocking" : "not blocking"}, for the ${askedOf}${by(byStaff)}: ${text}`);
  return [`Record so far:\n${decisions.join("\n") || "- nothing yet"}`, `Open items:\n${open.join("\n") || "- none yet"}`].join("\n\n");
}

/** What the AI gets: the concept, its record and files, then the conversation. Never customer, factory, or staff names, costs, or quotes. */
export async function conceptMessages(concept: ProductConcept, req: PayloadRequest): Promise<ModelMessage[]> {
  const about = [
    `Product concept: ${concept.name}`,
    `Revision: ${concept.revision}`,
    `Description: ${concept.description?.trim() || "none given"}`,
    `Images and files: ${concept.files?.length || "none"}`,
    recordText(concept),
  ].join("\n\n");
  return [
    { role: "user", content: [...(await fileParts(concept, req)), { type: "text", text: forAi(about, concept) }] },
    ...(concept.conversation ?? []).map(({ from, text }): ModelMessage => ({ role: from === "ai" ? "assistant" : "user", content: forAi(text, concept) })),
  ];
}
