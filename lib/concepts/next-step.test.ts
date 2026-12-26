import { describe, expect, it } from "vitest";

import { nextStep } from "./next-step";
import { byKind } from "./record";

type Concept = Parameters<typeof nextStep>[0];
const concept = (change: object = {}) =>
  ({ status: "inDiscovery", conversation: [{ from: "ai" }], openItems: [], spec: { sections: [{ title: "Purpose" }] }, specIsCurrent: true, ...change }) as unknown as Concept;
const step = (change?: object) => nextStep(concept(change), ["request-approval", "hold", "close"]);

describe("nextStep", () => {
  it("offers approval only when it can be asked for", () => {
    expect(step().action).toBe("request-approval");
    expect(step({ specIsCurrent: false })).toMatchObject({ label: "Draft it again", canDraft: true });
    expect(step({ spec: { sections: [] } })).toMatchObject({ label: "Draft the specification", canDraft: true });
    expect(step({ openItems: [{ blocking: true }] })).toMatchObject({ tab: "conversation", label: "Answer the AI" });
    expect(step({ conversation: [{ from: "staff" }] })).toMatchObject({ tab: "conversation" });
    for (const change of [{ specIsCurrent: false }, { openItems: [{ blocking: true }] }, { conversation: [] }]) expect(step(change).action).toBeUndefined();
  });

  it("gives the forward step of other statuses, to those who can take it", () => {
    expect(nextStep(concept({ status: "readyForApproval" }), ["approve", "return", "hold"]).action).toBe("approve");
    expect(nextStep(concept({ status: "readyForApproval" }), ["withdraw", "hold"]).action).toBeUndefined();
    expect(nextStep(concept(), [])).toEqual({ text: "The submitter is working on this with the AI product manager.", action: undefined });
  });
});

describe("byKind", () => {
  it("groups the record, keeping each group's order", () => {
    const rows = ["recommendation", "decision", "assumption", "decision"].map((kind, index) => ({ kind, text: String(index) }));
    expect(byKind(rows as never)?.map(({ text }) => text)).toEqual(["1", "3", "2", "0"]);
    expect(byKind(null)).toBeNull();
  });
});
