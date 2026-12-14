import { describe, expect, it } from "vitest";

import { fitDescription } from "./seo";

describe("fitDescription", () => {
  it("keeps short text as one line", () => {
    expect(fitDescription("We sourced\n bags in two weeks.")).toBe("We sourced bags in two weeks.");
  });

  it("drops whole trailing sentences to fit", () => {
    expect(fitDescription("First sentence. Second sentence. Third sentence.", 35)).toBe(
      "First sentence. Second sentence.",
    );
  });

  it("cuts a long first sentence at a word and adds an ellipsis", () => {
    const result = fitDescription("We designed, sourced, and delivered branded bags for every ship", 30);
    expect(result).toBe("We designed, sourced, and…");
    expect(result.length).toBeLessThanOrEqual(30);
  });
});
