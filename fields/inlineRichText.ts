import {
  BoldFeature,
  FixedToolbarFeature,
  InlineToolbarFeature,
  ItalicFeature,
  LinkFeature,
  ParagraphFeature,
  StrikethroughFeature,
  UnderlineFeature,
  lexicalEditor,
} from "@payloadcms/richtext-lexical";
import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import type { RichTextField } from "payload";

import { validateRichTextLength } from "../lib/rich-text";

type Options = Pick<RichTextField, "name" | "admin"> & { maxLength: number };

/**
 * A required rich text field of paragraphs with inline styles only (bold,
 * italic, underline, strikethrough, links to web addresses), for short text
 * shown on cards and in headers. `maxLength` counts the visible text.
 */
export const inlineRichTextField = ({ maxLength, ...field }: Options): RichTextField => ({
  ...field,
  type: "richText",
  required: true,
  editor: lexicalEditor({
    features: [
      ParagraphFeature(),
      BoldFeature(),
      ItalicFeature(),
      UnderlineFeature(),
      StrikethroughFeature(),
      LinkFeature({ enabledCollections: [] }),
      FixedToolbarFeature(),
      InlineToolbarFeature(),
    ],
  }),
  validate: (value) => validateRichTextLength(value as SerializedEditorState | null | undefined, maxLength),
});
