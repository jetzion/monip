import { beforeEach, describe, expect, it, vi } from "vitest";

const blob = vi.hoisted(() => ({ put: vi.fn(), get: vi.fn(), del: vi.fn() }));
const oidc = vi.hoisted(() => ({ getVercelOidcToken: vi.fn() }));
vi.mock("@vercel/blob", () => blob);
vi.mock("@vercel/oidc", () => oidc);

import { privateBlobAdapter } from "./private-blob";

const collection = { slug: "receipts", fields: [], upload: true } as never;
const adapter = privateBlobAdapter("store_private")({ collection });
const credentials = { storeId: "store_private", oidcToken: "short-lived" };
const doc = { id: 1, prefix: "" };
const serve = () => adapter.staticHandler({} as never, { doc, params: { collection: "receipts", filename: "taxi.jpg" } });

describe("private receipt storage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    oidc.getVercelOidcToken.mockResolvedValue("short-lived");
  });

  it("uploads privately to the receipts store, never replacing a file", async () => {
    const file = { buffer: Buffer.from("x"), filename: "taxi.jpg", filesize: 1, mimeType: "image/jpeg" };
    await adapter.handleUpload({ collection, data: {}, file, req: {} as never, clientUploadContext: undefined, storageFilePath: "taxi.jpg" });
    expect(blob.put).toHaveBeenCalledWith("taxi.jpg", file.buffer, expect.objectContaining({ ...credentials, access: "private" }));
    expect(blob.put.mock.calls[0][2]).not.toHaveProperty("allowOverwrite");
  });

  it("stores nothing without its own credential, so never falls back to the public store", async () => {
    oidc.getVercelOidcToken.mockRejectedValue(new Error("no token"));
    const file = { buffer: Buffer.from("x"), filename: "taxi.jpg", filesize: 1, mimeType: "image/jpeg" };
    await expect(
      Promise.resolve(adapter.handleUpload({ collection, data: {}, file, req: {} as never, clientUploadContext: undefined, storageFilePath: "taxi.jpg" })),
    ).rejects.toThrow("no token");
    expect(blob.put).not.toHaveBeenCalled();
  });

  it("serves a file from the private store without letting it be cached", async () => {
    blob.get.mockResolvedValue({ statusCode: 200, stream: new Blob(["photo"]).stream(), blob: { contentType: "image/jpeg", size: 5 } });
    const response = await serve();
    expect(blob.get).toHaveBeenCalledWith("taxi.jpg", { ...credentials, access: "private", useCache: false });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    expect(await response.text()).toBe("photo");
  });

  it("only downloads files a browser should not open, such as an SVG", async () => {
    const disposition = async (contentType: string) => {
      blob.get.mockResolvedValue({ statusCode: 200, stream: new Blob(["x"]).stream(), blob: { contentType, size: 1 } });
      return (await serve()).headers.get("Content-Disposition");
    };
    expect(await disposition("image/svg+xml")).toBe("attachment");
    expect(await disposition("text/plain")).toBe("attachment");
    expect(await disposition("application/pdf")).toBeNull();
  });

  it("answers 404 for a missing file", async () => {
    blob.get.mockResolvedValue(null);
    expect((await serve()).status).toBe(404);
  });

  it("deletes from the private store", async () => {
    await adapter.handleDelete({ collection, doc: doc as never, filename: "taxi.jpg", req: {} as never, storageFilePath: "taxi.jpg" });
    expect(blob.del).toHaveBeenCalledWith("taxi.jpg", credentials);
  });
});
