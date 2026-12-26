"use client";

import type { DefaultTypedEditorState } from "@payloadcms/richtext-lexical";
import { RenderLexical } from "@payloadcms/richtext-lexical/client";
import { useEffect, useRef } from "react";

const LABEL = "Your answer";
const BUTTONS: Record<string, string> = { bold: "Bold", italic: "Italic", underline: "Underline", paragraph: "Plain text", unorderedList: "Bulleted list", orderedList: "Numbered list" };

/** Payload's editor has no names for screen readers: this adds them. */
function nameControls(editor: HTMLElement) {
  editor.querySelector('[contenteditable="true"]')?.setAttribute("aria-label", LABEL);
  for (const [key, name] of Object.entries(BUTTONS)) {
    const button = editor.querySelector(`[data-button-key="${key}"]`);
    button?.setAttribute("aria-label", name);
    button?.setAttribute("title", name);
  }
}

type Props = { value: DefaultTypedEditorState | undefined; onChange: (value: DefaultTypedEditorState) => void };

/** The rich text field for an answer to the AI product manager. */
export function ConceptAnswer({ value, onChange }: Props) {
  const editor = useRef<HTMLDivElement>(null);

  // The editor loads after this component, and its toolbar later still.
  useEffect(() => {
    const observer = new MutationObserver(() => nameControls(editor.current!));
    observer.observe(editor.current!, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={editor}>
      <RenderLexical
        name="answer"
        label={LABEL}
        path="conceptAnswer"
        schemaPath="collection.product-concepts.conversation.rich"
        value={value}
        setValue={(next) => onChange(next as DefaultTypedEditorState)}
      />
    </div>
  );
}
