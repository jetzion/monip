import type { PayloadRequest } from "payload";
import { beforeEach, expect, it, vi } from "vitest";

const blob = vi.hoisted(() => ({ issueSignedToken: vi.fn() }));
const presigned = vi.hoisted(() => ({ handleUploadPresigned: vi.fn() }));
vi.mock("@vercel/blob", () => blob);
vi.mock("@vercel/blob/client", () => presigned);
vi.mock("@vercel/oidc", () => ({ getVercelOidcToken: async () => "short-lived" }));

import { uploadEndpoint } from "./upload-endpoint";

type Body = Record<string, unknown>;
type Place = { pathname: string; filename: string; contentType: string; clientUploadContext: { signedReceipt: string } };

/** A request by this person; the admin may add quotes, employees only files. */
const request = (body: Body, user: { id: number; role: string } | null = { id: 1, role: "employee" }) => {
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
const reserve = async (body: Body, user?: { id: number; role: string }) => (await (await post(request(body, user))).json()) as Place;
const link = (pathname: string, clientPayload: Body, user?: { id: number; role: string }) =>
  post(request({ type: "blob.generate-presigned-url", payload: { pathname, clientPayload: JSON.stringify(clientPayload), multipart: false } }, user));

beforeEach(() => {
  vi.clearAllMocks();
  blob.issueSignedToken.mockResolvedValue({ token: "signed" });
  presigned.handleUploadPresigned.mockImplementation(async ({ body, getSignedToken }) => getSignedToken(body.payload.pathname, body.payload.clientPayload, false));
});

it("reserves a private place under a name nobody can guess, with the type we store", async () => {
  const place = await reserve({ collectionSlug: "concept-files", filename: "Bag front.DXF" });
  expect(place.pathname).toMatch(/^concept-files\/[0-9a-f-]{36}\/.*-[0-9a-f]{8}\.dxf$/i);
  expect(place.pathname.endsWith(`/${place.filename}`)).toBe(true);
  expect(place.contentType).toBe("text/plain");
});

it("gives a short link to the private store for that place, type, and size only", async () => {
  const { pathname, clientUploadContext } = await reserve({ collectionSlug: "concept-files", filename: "bag.png" });
  await link(pathname, { collectionSlug: "concept-files", signedReceipt: clientUploadContext.signedReceipt });
  const [options] = blob.issueSignedToken.mock.calls[0];
  expect(options).toMatchObject({ storeId: "store_private", oidcToken: "short-lived", pathname, operations: ["put"], allowedContentTypes: ["image/png"], maximumSizeInBytes: 25 * 1024 * 1024 });
  expect(options.validUntil).toBeLessThanOrEqual(Date.now() + 10 * 60 * 1000);
});

it("refuses another place, person, collection, or no receipt", async () => {
  const { pathname, clientUploadContext } = await reserve({ collectionSlug: "concept-files", filename: "bag.png" });
  const { signedReceipt } = clientUploadContext;
  const good = { collectionSlug: "concept-files", signedReceipt };
  await expect(link(pathname.replace("bag", "bog"), good)).rejects.toThrow();
  await expect(link(pathname, good, { id: 2, role: "employee" })).rejects.toThrow();
  await expect(link(pathname, { ...good, collectionSlug: "concept-quotes" }, { id: 1, role: "admin" })).rejects.toThrow();
  await expect(link(pathname, { collectionSlug: "concept-files" })).rejects.toThrow();
  expect(blob.issueSignedToken).not.toHaveBeenCalled();
});

it("refuses those without access, other collections, other file types, and other requests", async () => {
  await expect(post(request({ collectionSlug: "concept-files", filename: "bag.png" }, null))).rejects.toThrow();
  await expect(reserve({ collectionSlug: "concept-quotes", filename: "quote.pdf" })).rejects.toThrow();
  await expect(reserve({ collectionSlug: "media", filename: "bag.png" })).rejects.toThrow("Invalid upload");
  await expect(reserve({ collectionSlug: "concept-files", filename: "page.html" })).rejects.toThrow("Use a JPG");
  await expect(post(request({ type: "blob.upload-completed", payload: {} }))).rejects.toThrow("Invalid upload");
});
