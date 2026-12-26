import { convertLexicalToMarkdown, editorConfigFactory, type SanitizedServerEditorConfig } from "@payloadcms/richtext-lexical";
import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import type { FlattenedField, PayloadRequest, RichTextField } from "payload";

import type { ProductConcept } from "../../payload-types";

/** An answer as staff formatted it. */
export type Answer = NonNullable<NonNullable<ProductConcept["conversation"]>[number]["rich"]>;

const named = (fields: FlattenedField[], name: string) => fields.find((field) => field.name === name);

/** The editor of the conversation's rich text field. */
export function answerConfig(req: PayloadRequest): SanitizedServerEditorConfig {
  const conversation = named(req.payload.collections["product-concepts"].config.flattenedFields, "conversation") as { flattenedFields: FlattenedField[] };
  return editorConfigFactory.fromField({ field: named(conversation.flattenedFields, "rich") as RichTextField });
}

/** An answer as text for the AI, with its lists; empty when it has no words or is not something our editor makes. */
export function answerText(data: Answer, editorConfig: SanitizedServerEditorConfig): string {
  // Without Markdown's backslashes: "Foo\_Bar" would not be recognized as a customer's name.
  return convertLexicalToMarkdown({ data: data as unknown as SerializedEditorState, editorConfig }).replace(/\\([\\`*_~])/g, "$1").trim();
}
