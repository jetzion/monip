import type { PayloadRequest } from "payload";
import { verifyClientUploadReceipt } from "payload/internal";
import { beforeEach, expect, it, vi } from "vitest";

const blob = vi.hoisted(() => ({ issueSignedToken: vi.fn(), presignUrl: vi.fn() }));
vi.mock("@vercel/blob", () => blob);
vi.mock("@vercel/oidc", () => ({ getVercelOidcToken: async () => "short-lived" }));

import { uploadEndpoint } from "./upload-endpoint";

type Body = Record<string, unknown>;
type User = { id: number; role: string } | null;
type Place = { filename: string; contentType: string; url: string; clientUploadContext: { signedReceipt: string } };
const employee = { id: 1, role: "employee" };

/** A request by this person; only an admin may add quotes. */
const request = (body: Body, user: User = employee) => {
  const collection = (create: () => boolean) => ({ config: { access: { create, update: () => false }, upload: {} } });
  return {
    json: async () => body,
    user: user && { ...user, collection: "users" },
    t: (key: string) => key,
    payload: {
      secret: "test",
      collections: { "concept-files": collection(() => Boolean(user)), "concept-quotes": collection(() => user?.role === "admin"), media: collection(() => true) },
      find: async () => ({ docs: [] }),
      db: { findOne: async () => null },
    },
  } as unknown as PayloadRequest;
};
const post = uploadEndpoint("store_private");
const reserve = async (body: Body, user?: User) => (await (await post(request(body, user))).json()) as Place;

beforeEach(() => {
  vi.clearAllMocks();
  blob.issueSignedToken.mockResolvedValue({ delegationToken: "token" });
  blob.presignUrl.mockResolvedValue({ presignedUrl: "https://store.example/link" });
});

it("gives a short link to one new place in the private store, for that type and size only", async () => {
  const place = await reserve({ collectionSlug: "concept-files", filename: "Bag front.DXF", size: 10 });
  expect(place).toMatchObject({ contentType: "text/plain", url: "https://store.example/link" });
  const [token] = blob.issueSignedToken.mock.calls[0];
  const limits = { allowedContentTypes: ["text/plain"], maximumSizeInBytes: 25 * 1024 * 1024 };
  expect(token).toMatchObject({ storeId: "store_private", oidcToken: "short-lived", operations: ["put"], ...limits });
  expect(token.pathname).toMatch(/^concept-files\/[0-9a-f-]{36}\/.*-[0-9a-f]{8}\.dxf$/i);
  expect(token.pathname.endsWith(`/${place.filename}`)).toBe(true);
  expect(token.validUntil).toBeLessThanOrEqual(Date.now() + 10 * 60 * 1000);
  expect(blob.presignUrl.mock.calls[0][1]).toMatchObject({ access: "private", operation: "put", pathname: token.pathname, allowOverwrite: false, ...limits });
});

it("signs a receipt that only this person can use, for this collection", async () => {
  const { signedReceipt } = (await reserve({ collectionSlug: "concept-files", filename: "bag.png" })).clientUploadContext;
  const verify = (collectionSlug: string, user: User) => verifyClientUploadReceipt({ collectionSlug, req: request({}, user), signedReceipt: signedReceipt as never });
  expect(verify("concept-files", employee).filename).toMatch(/^bag-/);
  expect(() => verify("concept-files", { id: 2, role: "employee" })).toThrow();
  expect(() => verify("concept-quotes", employee)).toThrow();
});

it("refuses those without access, other collections, other file types, and files that are too large", async () => {
  await expect(reserve({ collectionSlug: "concept-files", filename: "bag.png" }, null)).rejects.toThrow();
  await expect(reserve({ collectionSlug: "concept-quotes", filename: "quote.pdf" })).rejects.toThrow();
  await expect(reserve({ collectionSlug: "media", filename: "bag.png" })).rejects.toThrow("Invalid upload");
  await expect(reserve({ collectionSlug: "concept-files", filename: "page.html" })).rejects.toThrow("Use a JPG");
  await expect(reserve({ collectionSlug: "concept-files", filename: "bag.png", size: 25 * 1024 * 1024 + 1 })).rejects.toThrow("up to 25 MB");
  expect(blob.issueSignedToken).not.toHaveBeenCalled();
});
