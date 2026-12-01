import { describe, expect, it } from "vitest";

// Not exported by the package: decides how Payload reads a browser (client) upload back from Blob.
import { getFileContentRequirement } from "../../node_modules/payload/dist/uploads/getFileContentRequirement.js";

import { Media, MEDIA_MIME_TYPES } from "../../collections/Media";

describe("Media client uploads", () => {
  it("are read in full, never through the 1 MB header probe that hung", () => {
    const uploadConfig = { ...(Media.upload as object), disableLocalStorage: true };
    for (const mimeType of MEDIA_MIME_TYPES) {
      expect(getFileContentRequirement({ hasSizeEdits: false, mimeType, uploadConfig: uploadConfig as never })).toBe("full");
    }
  });
});
