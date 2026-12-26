import {
  BoldFeature,
  FixedToolbarFeature,
  ItalicFeature,
  lexicalEditor,
  OrderedListFeature,
  ParagraphFeature,
  UnderlineFeature,
  UnorderedListFeature,
} from "@payloadcms/richtext-lexical";

/** What staff can use in an answer to the AI product manager: simple styles and lists. */
export const answerEditor = lexicalEditor({
  admin: {
    placeholder: "Write your answer.",
    // No handles for adding and moving blocks beside the text: they look like part of a list.
    hideAddBlockButton: true,
    hideDraggableBlockElement: true,
    hideGutter: true,
    hideInsertParagraphAtEnd: true,
  },
  features: [ParagraphFeature(), BoldFeature(), ItalicFeature(), UnderlineFeature(), UnorderedListFeature(), OrderedListFeature(), FixedToolbarFeature({ customGroups: { text: { type: "buttons" } } })],
});
