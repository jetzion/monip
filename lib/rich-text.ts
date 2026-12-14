import type { SerializedEditorState, SerializedLexicalNode } from "@payloadcms/richtext-lexical/lexical";
import { convertLexicalToPlaintext } from "@payloadcms/richtext-lexical/plaintext";

type RichTextValue = SerializedEditorState | null | undefined;

const plainOf = (root: SerializedEditorState["root"], children: SerializedLexicalNode[]) =>
  convertLexicalToPlaintext({ data: { root: { ...root, children } } }).trim();

/** The visible text of a rich text value, trimmed; empty when there is none. */
export const richTextToPlain = (value: RichTextValue) => (value?.root ? plainOf(value.root, value.root.children) : "");

/** Validates a required one-paragraph rich text field against a visible-text limit. */
export function validateInlineRichText(value: RichTextValue, maxLength: number): true | string {
  const text = richTextToPlain(value);
  if (!value || !text) return "This field is required.";
  if (text.length > maxLength) return `Keep this to ${maxLength} characters or fewer (now ${text.length}).`;
  const paragraphs = value.root.children.filter((node) => plainOf(value.root, [node]));
  if (paragraphs.length > 1) return "Keep this to one paragraph.";
  return true;
}
