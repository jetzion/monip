import { expect, it } from "vitest";

import { fitWithin, MAX_UPLOAD_BYTES, shrinkPhoto } from "./shrink-photo";

it("fits photos within the limit, keeping their shape", () => {
  expect(fitWithin(4000, 3000, 2400)).toEqual({ width: 2400, height: 1800 });
  expect(fitWithin(3000, 6000, 2400)).toEqual({ width: 1200, height: 2400 });
  expect(fitWithin(800, 600, 2400)).toEqual({ width: 800, height: 600 });
});

it("refuses a PDF above the upload limit and keeps a smaller one", async () => {
  const pdf = (size: number) => new File([new Uint8Array(size)], "r.pdf", { type: "application/pdf" });
  const small = pdf(1000);
  expect(await shrinkPhoto(small)).toBe(small);
  await expect(shrinkPhoto(pdf(MAX_UPLOAD_BYTES + 1))).rejects.toThrow("4 MB");
});
