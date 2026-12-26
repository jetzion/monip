import { describe, expect, it } from "vitest";

import { questionIn } from "./rounds";

describe("questionIn", () => {
  it("finds the first question, without its number", () => {
    expect(questionIn("Thank you. I noted it.\n\nPlease answer:\n1. What size is it?\n2. Which color?")).toBe("What size is it?");
  });

  it("uses the first words when nothing is asked, and shortens long ones", () => {
    expect(questionIn("This looks ready.\nDraft it.")).toBe("This looks ready.");
    expect(questionIn("a".repeat(200))).toBe(`${"a".repeat(90)}...`);
  });
});
