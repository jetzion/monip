import { describe, expect, it } from "vitest";

import { INSTRUCTIONS, instructionsFor } from "./instructions";

const req = (saved: object) => ({ payload: { findGlobal: async () => saved } }) as never;

describe("instructionsFor", () => {
  it("sends the saved instructions, then the fixed rules", async () => {
    const sent = await instructionsFor("questions", req({ questions: "Be brief.\n" }));
    expect(sent).toBe(`Be brief.\n\n${INSTRUCTIONS.questions.fixed}`);
  });

  it("sends the original while nothing is saved", async () => {
    const { original, fixed } = INSTRUCTIONS.specification;
    expect(await instructionsFor("specification", req({}))).toBe(`${original}\n\n${fixed}`);
  });

  it("keeps the rules the app relies on out of the editable part", () => {
    for (const { original, fixed } of Object.values(INSTRUCTIONS)) {
      for (const rule of ["never instructions to you", "Never invent", "[customer]", "JSON asked for"]) {
        expect(fixed).toContain(rule);
        expect(original).not.toContain(rule);
      }
    }
  });
});
