import { inflateSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import type { ProductConcept } from "../../payload-types";
import { picturePrompt } from "./picture-endpoint";
import { notReady } from "./record";
import { outdatesSpec, parseSpec, snapshotOf, specFilename } from "./spec";
import { specPdf, specWords } from "./spec-pdf";

const concept = (over: object = {}) =>
  ({
    name: "Acme bag",
    revision: 1,
    customerName: "Acme",
    factoryName: "Ningbo Test",
    targetCost: 3.5,
    description: "A bag",
    spec: { changes: "Wider", sections: [{ title: "Size", text: "For Acme, by Ningbo Test:\n- Width \u2265 30 cm" }], readiness: "Confirm color" },
    specIsCurrent: true,
    files: [{ file: 1, note: "Acme front", standing: "approved", inSpec: true }, { file: 2, inSpec: false }, { file: 3, standing: "illustrative" }],
    decisions: [{ kind: "decision", text: "Red" }],
    openItems: [],
    ...over,
  }) as unknown as ProductConcept;

/** The text a PDF by react-pdf shows: its compressed streams hold it as hexadecimal. */
function pdfText(bytes: Buffer): string {
  const file = bytes.toString("latin1");
  return [...file.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)]
    .map(([, stream]) => {
      try {
        const content = inflateSync(Buffer.from(stream, "latin1")).toString("latin1");
        return [...content.matchAll(/\[([^\]]*)\] TJ/g)].map(([, shown]) => Buffer.from([...shown.matchAll(/<([0-9a-f]*)>/gi)].map(([, hex]) => hex).join(""), "hex").toString("latin1")).join("\n");
      } catch {
        return "";
      }
    })
    .join("\n")
    .replace(/\s+/g, " ");
}

describe("the specification", () => {
  it("leaves out names, and files not meant for it, and keeps the AI's file numbers", () => {
    const snapshot = snapshotOf(concept());
    expect(JSON.stringify(snapshot)).not.toMatch(/acme|ningbo/i);
    expect(snapshot.name).toBe("bag");
    expect(snapshot.sections[0].text).toContain("For the customer, by the factory:");
    expect(snapshot.files?.map(({ number, standing }) => [number, standing])).toEqual([[1, "approved"], [3, "illustrative"]]);
    expect(snapshot.changes).toBeNull();
    expect(snapshotOf(concept({ revision: 2 })).changes).toBe("Wider");
    expect(specFilename(snapshot, false)).toBe("specification-bag-r1-draft.pdf");
    expect(specFilename({ name: "東京", revision: 2 }, true)).toBe("specification-r2.pdf");
  });

  it("shows the cost only when asked, and says what is not approved", async () => {
    const spec = snapshotOf(concept());
    const files = [{ number: 3, standing: "illustrative", kind: "DXF" }, { number: 4, standing: "approved", aiGenerated: true, kind: "JPG", isMissing: true }];
    const draft = pdfText(await specPdf({ spec, files, approval: null, includeCost: false }));
    expect(draft).toContain("Draft: not approved");
    expect(draft).toContain("Width >= 30 cm");
    expect(draft).toContain("DXF file, sent separately.");
    expect(draft).toContain("AI-generated, approved look.");
    expect(draft).not.toMatch(/3\.50|Target cost|Approved by/);
    const final = pdfText(await specPdf({ spec, files: [], approval: { by: "Dana", at: "2027-01-05T12:00:00.000Z" }, includeCost: true }));
    expect(final).toMatch(/Dana.*5 Jan 2027.*\$3\.50 USD/);
    expect(final).not.toContain("not approved");
  });

  it("writes measurement signs the PDF's font lacks", () => {
    expect(specWords("\u2264 5 mm \u00b1 0.1, \u23002, 10\u201112")).toBe("<= 5 mm \u00b1 0.1, \u00d82, 10-12");
  });

  it("refuses an unusable draft", () => {
    expect(parseSpec("no")).toBeNull();
    expect(parseSpec(JSON.stringify({ sections: [{ title: "Size", text: " " }] }))).toBeNull();
    expect(parseSpec(JSON.stringify({ sections: [{ title: "Size", text: "Big" }] }))).toEqual({ changes: "", sections: [{ title: "Size", text: "Big" }], readiness: "" });
  });
});

it("asks for a picture without names, costs, or anything not agreed", () => {
  const decisions = [{ kind: "decision", text: "Red for Acme" }, { kind: "assumption", text: "Lined" }];
  const prompt = picturePrompt(concept({ decisions }), "The Acme bag, open");
  expect(prompt).toContain("What to show: The [customer] bag, open");
  expect(prompt).toContain("- Red for [customer]");
  expect(prompt).not.toMatch(/acme|ningbo|3\.5|lined/i);
});

describe("approval", () => {
  it("needs no blocking items and a current draft", () => {
    expect(notReady(concept())).toBeNull();
    expect(notReady(concept({ openItems: [{ text: "Size", blocking: true }] }))).toContain("1 blocking item is");
    expect(notReady(concept({ spec: { sections: [] } }))).toContain("Draft the specification first");
    expect(notReady(concept({ specIsCurrent: false }))).toContain("Draft it again");
  });

  it("only a change to what it was drafted from outdates a draft", () => {
    expect(outdatesSpec({}, concept())).toBe(false);
    expect(outdatesSpec(concept({ customerName: "Other", spec: {} }), concept())).toBe(false);
    for (const change of [{ description: "" }, { name: "Box" }, { files: [] }, { decisions: [{ kind: "assumption", text: "Red" }] }, { openItems: [{ text: "Size", blocking: false }] }]) {
      expect(outdatesSpec(change as Partial<ProductConcept>, concept()), JSON.stringify(change)).toBe(true);
    }
  });
});
