import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import { RichText, type JSXConvertersFunction } from "@payloadcms/richtext-lexical/react";

/** Paragraphs become inline content joined by spaces, so the caller's own `<p>` wraps the text. */
const inlineConverters: JSXConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  paragraph: ({ node, nodesToJSX }) => <>{nodesToJSX({ nodes: node.children })} </>,
});

/** Renders a rich text value (from `inlineRichTextField`) as one run of text inside the caller's element, e.g. a card preview. */
export function InlineRichText({ data }: { data: SerializedEditorState }) {
  return <RichText data={data} converters={inlineConverters} disableContainer />;
}
