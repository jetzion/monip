import { describe, expect, it } from "vitest";

import { versionMediaUrl } from "./versioned-url";

const run = (doc: Record<string, unknown>) => versionMediaUrl({ doc } as never) as Record<string, unknown>;

describe("versionMediaUrl", () => {
  it("gives two uploads with the same file name different URLs", () => {
    const url = "/api/media/file/Ring.jpeg";
    expect(run({ url, _objectKey: "fc9d387a" }).url).toBe("/api/media/file/Ring.jpeg?v=fc9d387a");
    expect(run({ url, _objectKey: "f08a5a0a" }).url).toBe("/api/media/file/Ring.jpeg?v=f08a5a0a");
  });

  it("keeps the plain URL for files without a folder, reads without _objectKey, and repeat reads", () => {
    expect(run({ url: "/api/media/file/a.png", _objectKey: null }).url).toBe("/api/media/file/a.png");
    expect(run({ url: "/api/media/file/a.png" }).url).toBe("/api/media/file/a.png");
    expect(run({ url: "/api/media/file/a.png?v=x", _objectKey: "y" }).url).toBe("/api/media/file/a.png?v=x");
  });
});
