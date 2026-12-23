import { expect, it } from "vitest";

import { printable } from "./report-pdf";

it("keeps letters the PDF font has, and replaces the others", () => {
  expect(printable("Café “Ñ” – €5")).toBe("Café “Ñ” – €5");
  expect(printable("Čeněk")).toBe("Cenek");
  expect(printable("東京")).toBe("??");
});
