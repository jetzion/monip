import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import { convertLexicalToPlaintext } from "@payloadcms/richtext-lexical/plaintext";

type RichTextValue = SerializedEditorState | null | undefined;

/** The visible text of a rich text value, trimmed; empty when there is none. */
export const richTextToPlain = (value: RichTextValue) =>
  value?.root ? convertLexicalToPlaintext({ data: value }).trim() : "";

/**
 * Validates a required rich text field against a visible-text limit. A break
 * between paragraphs counts as one character.
 */
export function validateRichTextLength(value: RichTextValue, maxLength: number): true | string {
  const length = richTextToPlain(value).replace(/\s+/g, " ").length;
  if (length === 0) return "This field is required.";
  if (length > maxLength) return `Keep this to ${maxLength} characters or fewer (now ${length}).`;
  return true;
}
