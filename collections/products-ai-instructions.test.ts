import { describe, expect, it } from "vitest";

import { clearAiInstructionsOnPublish, Products } from "./Products";

const run = (data: Record<string, unknown>) =>
  clearAiInstructionsOnPublish({ data } as unknown as Parameters<typeof clearAiInstructionsOnPublish>[0]);

describe("AI additional instructions", () => {
  it("are cleared when the product is published and kept in drafts", () => {
    expect(run({ _status: "published", aiInstructions: "Stress the rim." })).toMatchObject({ aiInstructions: null });
    expect(run({ _status: "draft", aiInstructions: "Stress the rim." })).toMatchObject({ aiInstructions: "Stress the rim." });
  });

  it("are readable by admins and editors only", () => {
    const fields = JSON.stringify(Products.fields, (_key, value) => (typeof value === "function" ? "fn" : value));
    expect(fields).toContain('"name":"aiInstructions"');
    const read = findField(Products.fields, "aiInstructions")?.access?.read;
    const reqFor = (role?: string) => ({ req: { user: role ? { collection: "users", role } : null } }) as never;
    expect([read?.(reqFor("admin")), read?.(reqFor("editor")), read?.(reqFor("trainer")), read?.(reqFor())]).toEqual([true, true, false, false]);
  });
});

type AnyField = { name?: string; fields?: AnyField[]; tabs?: AnyField[]; access?: { read?: (args: never) => unknown } };

function findField(fields: AnyField[], name: string): AnyField | undefined {
  for (const field of fields) {
    if (field.name === name) return field;
    const nested = findField([...(field.fields ?? []), ...(field.tabs ?? [])], name);
    if (nested) return nested;
  }
  return undefined;
}
