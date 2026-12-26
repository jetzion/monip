import { describe, expect, it } from "vitest";

import { forAi, withFileNumbers, withoutNames } from "./brief";
import { markStaffEdits, mergeEntries, parseReading } from "./record";

const reading = (data: object) => parseReading(JSON.stringify({ reply: "Hello", decisions: [], openItems: [], ready: false, ...data }));

describe("parseReading", () => {
  it("reads the picture the AI offers, or none", () => {
    expect(reading({})?.imageIdea).toBe("");
    expect(reading({ imageIdea: " The lid open " })?.imageIdea).toBe("The lid open");
  });

  it("refuses what cannot be used", () => {
    expect(parseReading("not JSON")).toBeNull();
    expect(parseReading("null")).toBeNull();
    expect(reading({ reply: " " })).toBeNull();
  });

  it("never treats an unlabeled entry as agreed, or a concept with a blocking item as ready", () => {
    expect(reading({ decisions: [{ kind: "fact", text: "Steel" }, { text: "" }] })?.decisions).toEqual([{ kind: "assumption", text: "Steel" }]);
    expect(reading({ ready: true })?.ready).toBe(true);
    expect(reading({ ready: true, openItems: [{ text: "Size", blocking: true, askedOf: "nobody" }] })).toMatchObject({ ready: false, openItems: [{ askedOf: "salesperson" }] });
  });
});

describe("the record", () => {
  it("keeps what staff wrote and replaces the rest", () => {
    const current = [{ text: "Red", byStaff: true }, { text: "Blue", byStaff: false }];
    expect(mergeEntries(current, [{ text: "red" }, { text: "Green" }])).toEqual([{ text: "Red", byStaff: true }, { text: "Green", byStaff: false }]);
  });

  it("marks only what a person added or changed", () => {
    const before = [{ id: "a", text: "Red", byStaff: false }, { id: "b", text: "Blue", byStaff: false }];
    const now = [{ id: "a", text: "Red" }, { id: "b", text: "Navy" }, { text: "New" }];
    expect(markStaffEdits(now, before, ["text"])?.map((row) => (row as { byStaff?: boolean }).byStaff)).toEqual([false, true, true]);
    expect(markStaffEdits(undefined, before, ["text"])).toBeUndefined();
  });
});

describe("withoutNames", () => {
  it("hides whole names only, whatever their case", () => {
    const names = { customerName: "Acme (UK)", factoryName: "Bo" };
    expect(withoutNames("For ACME (uk), made at Bo. A box.", names)).toBe("For [customer], made at [factory]. A box.");
    expect(withoutNames("A box", { customerName: null, factoryName: "" })).toBe("A box");
  });
});

describe("withFileNumbers", () => {
  const files = (...names: string[]) => names.map((filename) => ({ file: { filename } })) as never;

  it("turns a file's name into its number, with or without what the upload added", () => {
    const two = files("bugs-05a0e261.webp", "Ateed logo-95f93dab.png");
    expect(withFileNumbers('The logo is "ateed logo-95F93DAB.png", not Bugs.webp.', two)).toBe('The logo is "File 2", not File 1.');
    expect(withFileNumbers("Ateed logo, mybugs.webp", two)).toBe("Ateed logo, mybugs.webp");
  });

  it("does not guess between files that had the same name", () => {
    expect(withFileNumbers("bag.png and bag-22222222.png", files("bag-11111111.png", "bag-22222222.png"))).toBe("bag.png and File 2");
  });

  it("finds a file whose name holds the customer's name", () => {
    expect(forAi("See acme-front.png for Acme", { files: files("acme-front-1a2b3c4d.png"), customerName: "Acme" } as never)).toBe("See File 1 for [customer]");
  });
});
