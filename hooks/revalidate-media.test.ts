import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));

import { revalidateReplacedMedia } from "./revalidate";

const run = (operation: "create" | "update", doc: object, previousDoc?: object) =>
  revalidateReplacedMedia({ doc, previousDoc, operation, req: { context: {} } } as never);

describe("revalidateReplacedMedia", () => {
  beforeEach(() => revalidatePath.mockClear());

  it("rebuilds the site when an item's file is replaced", () => {
    run("update", { _objectKey: "new", filename: "Ring.jpeg" }, { _objectKey: "old", filename: "Ring.jpeg" });
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("leaves pages alone for new media and text-only edits", () => {
    run("create", { _objectKey: "a", filename: "Ring.jpeg" });
    run("update", { _objectKey: "a", filename: "Ring.jpeg", alt: "New alt" }, { _objectKey: "a", filename: "Ring.jpeg", alt: "Old" });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
