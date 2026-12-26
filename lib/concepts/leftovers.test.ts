import type { Payload } from "payload";
import { beforeEach, expect, it, vi } from "vitest";

const blob = vi.hoisted(() => ({ list: vi.fn(), del: vi.fn() }));
vi.mock("@vercel/blob", () => blob);
vi.mock("@vercel/oidc", () => ({ getVercelOidcToken: async () => "short-lived" }));

import { deleteLeftovers } from "./leftovers";

const NOW = new Date("2027-01-10T08:00:00.000Z");
const OLD = "2027-01-08T08:00:00.000Z";
const credentials = { storeId: "store_private", oidcToken: "short-lived" };

const error = vi.fn();
/** Runs the cleanup with these stored files (path and upload time) and saved records. */
function clean(stored: [string, string][], saved: Partial<Record<string, { filename: string; _objectKey?: string }[]>>) {
  blob.list.mockImplementation(async ({ prefix, cursor }: { prefix: string; cursor?: string }) => {
    // One file a page.
    const all = stored.filter(([pathname]) => pathname.startsWith(prefix));
    const at = Number(cursor ?? 0);
    return { blobs: all.slice(at, at + 1).map(([pathname, uploadedAt]) => ({ pathname, uploadedAt: new Date(uploadedAt) })), hasMore: at + 1 < all.length, cursor: String(at + 1) };
  });
  const find = async ({ collection }: { collection: string }) => ({ docs: (saved[collection] ?? []).map((doc, id) => ({ id, prefix: collection, ...doc })) });
  return deleteLeftovers({ find, collections: { "concept-files": {}, "concept-quotes": {} }, logger: { error } } as unknown as Payload, "store_private", NOW);
}

beforeEach(() => vi.clearAllMocks());

it("deletes only old files that no record names, with the private store's credential", async () => {
  const deleted = await clean(
    [["concept-files/bag-1.png", OLD], ["concept-files/key-a/big-5.png", OLD], ["concept-files/key-b/left-2.png", OLD], ["concept-files/new-3.png", "2027-01-09T09:00:00.000Z"], ["concept-quotes/left-4.pdf", OLD]],
    // The browser stores its files in a folder of their own; the server does not.
    { "concept-files": [{ filename: "bag-1.png" }, { filename: "big-5.png", _objectKey: "key-a" }] },
  );
  expect(deleted).toBe(2);
  expect(blob.del.mock.calls).toEqual([[["concept-files/key-b/left-2.png"], credentials], [["concept-quotes/left-4.pdf"], credentials]]);
  for (const [options] of blob.list.mock.calls) expect(options).toMatchObject(credentials);
});

it("looks only in the folders of concept files and quotes", async () => {
  expect(await clean([["taxi.jpg", OLD], ["receipts/hotel.pdf", OLD]], {})).toBe(0);
  expect(new Set(blob.list.mock.calls.map(([{ prefix }]) => prefix))).toEqual(new Set(["concept-files/", "concept-quotes/"]));
  expect(blob.del).not.toHaveBeenCalled();
});

it("keeps a saved file whose accents are stored another way", async () => {
  expect(await clean([["concept-files/Pav\u0065\u0301-1.png", OLD]], { "concept-files": [{ filename: "Pav\u00e9-1.png" }] })).toBe(0);
  expect(blob.del).not.toHaveBeenCalled();
});

it("deletes nothing from a folder where a saved file is missing", async () => {
  expect(await clean([["concept-files/left-2.png", OLD]], { "concept-files": [{ filename: "bag-1.png" }] })).toBe(0);
  expect(blob.del).not.toHaveBeenCalled();
  expect(error).toHaveBeenCalledWith(expect.objectContaining({ collection: "concept-files", missing: 1 }));
});
