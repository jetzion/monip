import { describe, expect, it } from "vitest";

import { isFiltered } from "./empty-hints";

describe("isFiltered", () => {
  it("is false for a plain list", () => {
    expect(isFiltered(undefined)).toBe(false);
    expect(isFiltered({})).toBe(false);
    expect(isFiltered({ limit: "10", page: "2", sort: "-createdAt" })).toBe(false);
  });

  it("is true with a search or a filter", () => {
    expect(isFiltered({ search: "ring" })).toBe(true);
    expect(isFiltered({ where: { _status: { equals: "draft" } } })).toBe(true);
    expect(isFiltered({ "where[_status][equals]": "draft" })).toBe(true);
  });
});
