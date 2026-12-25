import type { Payload } from "payload";
import { expect, it, vi } from "vitest";

import type { ProductConcept } from "../../payload-types";
import { notifyConcept } from "./notify";
import type { ConceptAction } from "./options";

const concept = { id: 7, name: "Acme lamp", customerName: "Acme", factoryName: "Ningbo Test", targetCost: 9.75, submitter: 1, history: [{ comment: "Secret" }] } as unknown as ProductConcept;

async function sent(action: ConceptAction, actor = 5, active = true) {
  const find = vi.fn(async () => ({ docs: [{ email: "boss@example.com" }] }));
  const sendEmail = vi.fn(async (email: { to: string[]; subject: string; text: string }) => void email);
  await notifyConcept({ find, sendEmail, findByID: async () => ({ email: "sam@example.com", active }) } as unknown as Payload, action, concept, actor);
  return { emails: sendEmail.mock.calls.map(([email]) => email), where: JSON.stringify(find.mock.calls) };
}

it("asks active admins to approve, except whoever asked", async () => {
  const { emails, where } = await sent("request-approval");
  expect(emails).toMatchObject([{ to: ["boss@example.com"], subject: "Product concept to approve: lamp" }]);
  expect(emails[0].text).toContain("/admin/collections/product-concepts/7");
  expect(where).toContain('"equals":"admin"');
  expect(where).toContain('"not_equals":5');
});

it("tells the submitter the decision, with no names, costs, or comments", async () => {
  for (const action of ["approve", "return"] as const) {
    const { emails } = await sent(action);
    expect(emails).toMatchObject([{ to: ["sam@example.com"] }]);
    expect(JSON.stringify(emails)).not.toMatch(/acme|ningbo|9\.75|secret/i);
  }
});

it("sends nothing for other steps, one's own, or a closed account", async () => {
  for (const action of ["withdraw", "send", "revise", "close"] as const) expect((await sent(action)).emails, action).toEqual([]);
  expect((await sent("approve", 1)).emails).toEqual([]);
  expect((await sent("approve", 5, false)).emails).toEqual([]);
});
