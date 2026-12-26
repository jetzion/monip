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
  admin: { placeholder: "Write your answer. Start a line with \"1. \" or \"- \" for a list." },
  features: [ParagraphFeature(), BoldFeature(), ItalicFeature(), UnderlineFeature(), UnorderedListFeature(), OrderedListFeature(), FixedToolbarFeature()],
});
