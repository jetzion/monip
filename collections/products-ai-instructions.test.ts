import { describe, expect, it } from "vitest";

import { clearOnPublish, Products } from "./Products";

const run = (data: Record<string, unknown>) =>
  clearOnPublish({ data, value: "Stress the rim." } as unknown as Parameters<typeof clearOnPublish>[0]);

describe("AI additional instructions", () => {
  it("are cleared when the product is published and kept in drafts", () => {
    expect(run({ _status: "published" })).toBeNull();
    expect(run({ _status: "draft" })).toBe("Stress the rim.");
  });

  it.each([
    ["Content", Products.fields as AnyField[]],
    ["SEO", findField(Products.fields as AnyField[], "seo")?.fields ?? []],
  ])(
    "on the %s tab are readable by admins and editors only, and cleared on publish",
    (_tab, fields) => {
      const field = findField(fields, "aiInstructions");
      const read = field?.access?.read;
      const reqFor = (role?: string) => ({ req: { user: role ? { collection: "users", role } : null } }) as never;
      expect([read?.(reqFor("admin")), read?.(reqFor("editor")), read?.(reqFor("trainer")), read?.(reqFor())]).toEqual([true, true, false, false]);
      expect(field?.hooks?.beforeChange).toContain(clearOnPublish);
    },
  );
});

type AnyField = {
  name?: string;
  fields?: AnyField[];
  tabs?: AnyField[];
  access?: { read?: (args: never) => unknown };
  hooks?: { beforeChange?: unknown[] };
};

function findField(fields: AnyField[], name: string): AnyField | undefined {
  for (const field of fields) {
    if (field.name === name) return field;
    const nested = findField([...(field.fields ?? []), ...(field.tabs ?? [])], name);
    if (nested) return nested;
  }
  return undefined;
}
