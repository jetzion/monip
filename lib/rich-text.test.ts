import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import { describe, expect, it } from "vitest";

import { richTextToPlain, validateRichTextLength } from "./rich-text";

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

describe("validateRichTextLength", () => {
  it("accepts one styled paragraph within the limit", () => {
    expect(validateRichTextLength(doc(paragraph(text("Short "), text("bold", 1))), 20)).toBe(true);
  });

  it("requires visible text", () => {
    expect(validateRichTextLength(doc(paragraph()), 20)).toBe("This field is required.");
    expect(validateRichTextLength(undefined, 20)).toBe("This field is required.");
  });

  it("limits the visible text, not the JSON", () => {
    expect(validateRichTextLength(doc(paragraph(text("x".repeat(21)))), 20)).toMatch(/20 characters.*now 21/);
  });

  it("allows several paragraphs and counts each break as one character", () => {
    expect(validateRichTextLength(doc(paragraph(text("One.")), paragraph(text("Two."))), 9)).toBe(true);
    expect(validateRichTextLength(doc(paragraph(text("One.")), paragraph(text("Two."))), 8)).toMatch(/now 9/);
  });
});
