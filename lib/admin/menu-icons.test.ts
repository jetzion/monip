import { existsSync, readFileSync } from "node:fs";

import { expect, test } from "vitest";

const listed = (file: string, pattern: RegExp) =>
  [...readFileSync(`app/(payload)/${file}`, "utf8").matchAll(pattern)].flatMap((match) => match[1].split(",").map((slug) => slug.trim()));

const slugs = listed("admin-theme.scss", /^\$slugs: ([^;]+);/gm);

test("every page in a menu section has an icon", () => {
  const inSections = listed("custom.scss", /slugs: \(([^)]+)\)/g);
  expect(inSections.length).toBeGreaterThan(0);
  expect([...slugs].sort()).toEqual([...inSections].sort());
  expect(slugs.filter((slug) => !existsSync(`public/admin-icons/${slug}.svg`))).toEqual([]);
});
