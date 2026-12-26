import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));
// Runs what a request would run after its response.
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => void task() }));

import { revalidateHome, revalidateReplacedMedia } from "./revalidate";

const run = (operation: "create" | "update", doc: object, previousDoc?: object) =>
  revalidateReplacedMedia({ doc, previousDoc, operation, req: { context: {} } } as never);

beforeEach(() => {
  vi.useFakeTimers();
  revalidatePath.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("revalidateReplacedMedia", () => {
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

describe("revalidateHome", () => {
  const save = (status: string) => revalidateHome({ doc: { _status: status }, previousDoc: { _status: status }, req: { context: {} } } as never);

  it("refreshes the page at once and again later, for a rebuild that was already running", async () => {
    save("published");
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(revalidatePath.mock.calls.map(([path]) => path)).toEqual(["/", "/"]);
  });

  it("leaves the page alone for drafts", async () => {
    save("draft");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
