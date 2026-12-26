import { describe, expect, it } from "vitest";

import type { ProductConcept } from "../../payload-types";
import { beforeLastReply } from "./try-endpoint";

const ai = { from: "ai", text: "Which size?" };
const staff = { from: "staff", text: "Large." };
const decisions = [
  { kind: "decision", text: "Canvas", byStaff: true },
  { kind: "assumption", text: "Large", byStaff: false },
];
const concept = (conversation: object[]) => ({ conversation, decisions, openItems: [] }) as unknown as ProductConcept;

describe("beforeLastReply", () => {
  it("ends with the last answer from staff, and keeps the record", () => {
    const before = beforeLastReply(concept([ai, staff, ai]));
    expect(before.conversation).toEqual([ai, staff]);
    expect(before.decisions).toHaveLength(2);
  });

  it("keeps an answer the AI has not replied to", () => {
    expect(beforeLastReply(concept([ai, staff])).conversation).toEqual([ai, staff]);
  });

  it("starts a first review again, with only what staff recorded", () => {
    const before = beforeLastReply(concept([ai]));
    expect(before.conversation).toEqual([]);
    expect(before.decisions?.map(({ text }) => text)).toEqual(["Canvas"]);
  });
});
