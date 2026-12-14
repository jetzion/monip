import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import { describe, expect, it } from "vitest";

import { richTextToPlain, validateInlineRichText } from "./rich-text";

const text = (value: string, format = 0) => ({ type: "text", text: value, format, version: 1 });
const paragraph = (...children: object[]) => ({ type: "paragraph", version: 1, children });
const doc = (...children: object[]) =>
  ({ root: { type: "root", version: 1, children } }) as unknown as SerializedEditorState;

describe("richTextToPlain", () => {
  it("joins the visible text and ignores formatting", () => {
    expect(richTextToPlain(doc(paragraph(text("We delivered "), text("on time", 1), text("."))))).toBe(
      "We delivered on time.",
    );
  });

  it("is empty for no value", () => {
    expect(richTextToPlain(null)).toBe("");
  });
});

describe("validateInlineRichText", () => {
  it("accepts one styled paragraph within the limit", () => {
    expect(validateInlineRichText(doc(paragraph(text("Short "), text("bold", 1))), 20)).toBe(true);
  });

  it("requires visible text", () => {
    expect(validateInlineRichText(doc(paragraph()), 20)).toBe("This field is required.");
    expect(validateInlineRichText(undefined, 20)).toBe("This field is required.");
  });

  it("limits the visible text, not the JSON", () => {
    expect(validateInlineRichText(doc(paragraph(text("x".repeat(21)))), 20)).toMatch(/20 characters.*now 21/);
  });

  it("allows empty trailing paragraphs but not a second paragraph of text", () => {
    expect(validateInlineRichText(doc(paragraph(text("One.")), paragraph()), 20)).toBe(true);
    expect(validateInlineRichText(doc(paragraph(text("One.")), paragraph(text("Two."))), 20)).toBe(
      "Keep this to one paragraph.",
    );
  });
});
