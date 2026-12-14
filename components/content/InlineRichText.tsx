import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import { RichText, type JSXConvertersFunction } from "@payloadcms/richtext-lexical/react";

/** Paragraphs become plain inline content, so the caller's own `<p>` wraps the text. */
const inlineConverters: JSXConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  paragraph: ({ node, nodesToJSX }) => <>{nodesToJSX({ nodes: node.children })}</>,
});

/** Renders a one-paragraph rich text value (from `inlineRichTextField`) inside the caller's element. */
export function InlineRichText({ data }: { data: SerializedEditorState }) {
  return <RichText data={data} converters={inlineConverters} disableContainer />;
}
