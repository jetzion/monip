import { expect, it } from "vitest";

import { listWhere, pageHref, readListParams } from "./list";

it("reads known filters and ignores the rest", () => {
  expect(readListParams({ status: "submitted", claimant: "4", from: "2027-01-01", to: "2027-01-31", page: "2" })).toEqual({
    status: "submitted",
    claimant: "4",
    from: "2027-01-01",
    to: "2027-01-31",
    page: 2,
  });
  const none = { status: "", claimant: "", from: "", to: "", page: 1 };
  expect(readListParams({ status: "x", claimant: "4 or 1", from: "2027-13-01", to: ["a"], page: "-1" })).toEqual(none);
  expect(readListParams(undefined)).toEqual(none);
});

it("includes the whole last day and keeps the filters across pages", () => {
  const params = readListParams({ status: "paid", to: "2027-01-31" });
  expect(listWhere(params)).toEqual({ and: [{ status: { equals: "paid" } }, { createdAt: { less_than: "2027-02-01T00:00:00.000Z" } }] });
  expect(pageHref(params, 3)).toBe("?status=paid&to=2027-01-31&page=3");
  expect(pageHref(params, 1)).toBe("?status=paid&to=2027-01-31");
});
