import { describe, expect, it } from "vitest";

import { amountLabel, categoryGroups, emptyLine, lineData, lineForm, periodLabel, putLine } from "./view";

describe("the expense form", () => {
  it("saves what it shows, and nothing for empty fields", () => {
    expect(lineData(emptyLine())).toMatchObject({ date: null, category: null, amount: null, usdAmount: null, receipts: [] });
    const saved = {
      id: "a",
      date: "2027-01-05T00:00:00.000Z",
      category: "lodging",
      merchant: "Hotel",
      amount: 100,
      currency: "EUR",
      usdAmount: 112.35,
      paidWith: "personalCard",
      receipts: [{ id: 7, url: "/r.jpg", filename: "r.jpg", mimeType: "image/jpeg" }],
    } as never;
    expect(lineForm(saved)).toMatchObject({ date: "2027-01-05", amount: "100", receipts: [{ id: 7, isImage: true }] });
    expect(lineData(lineForm(saved))).toMatchObject({ id: "a", date: "2027-01-05", amount: 100, usdAmount: 112.35, receipts: [7] });
  });

  it("drops the reason for a missing receipt once there is a receipt", () => {
    const receipt = { id: 1, url: "", name: "", isImage: true };
    expect(lineData({ ...emptyLine(), missingReceiptReason: "Lost" }).missingReceiptReason).toBe("Lost");
    expect(lineData({ ...emptyLine(), missingReceiptReason: "Lost", receipts: [receipt] }).missingReceiptReason).toBeNull();
  });

  it("replaces only its own line, keeping lines added elsewhere", () => {
    const saved = [{ id: "a", n: 1 }, { id: "b", n: 2 }];
    expect(putLine(saved, { id: "a", n: 9 })).toEqual([{ id: "a", n: 9 }, { id: "b", n: 2 }]);
    expect(putLine(saved, { n: 3 } as never)).toHaveLength(3);
    expect(putLine(saved, { id: "gone", n: 3 })).toHaveLength(3);
  });
});

it("labels amounts and periods", () => {
  expect(amountLabel({ amount: "20.5", currency: "USD", usdAmount: "" })).toBe("$20.50");
  expect(amountLabel({ amount: "100", currency: "EUR", usdAmount: "112.35" })).toBe("EUR 100.00 ($112.35)");
  expect(amountLabel({ amount: "100", currency: "EUR", usdAmount: "" })).toContain("no USD amount yet");
  expect(periodLabel({ period: "month", month: "2027-01" })).toBe("January 2027");
  expect(periodLabel({ period: "trip", tripFrom: "2027-01-05T00:00:00.000Z", tripTo: "2027-01-09T00:00:00.000Z" })).toBe("5 Jan 2027 to 9 Jan 2027");
  expect(periodLabel({ period: "trip" })).toBe("No dates yet");
});

it("groups the categories", () => {
  const groups = categoryGroups();
  expect(groups).toHaveLength(9);
  expect(groups[0][0]).toBe("Travel");
});
