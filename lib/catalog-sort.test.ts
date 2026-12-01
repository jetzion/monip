import { describe, expect, it } from "vitest";

import { sortBySubcategory } from "./catalog-sort";

const bags = { id: 1, title: "Bags", sortOrder: 0 };
const jewelry = { id: 2, title: "Jewelry", sortOrder: 1 };
const totes = { id: 10, title: "Totes", sortOrder: 0 };
const backpacks = { id: 11, title: "Backpacks", sortOrder: 0 };
const rings = { id: 20, title: "Rings", sortOrder: 2 };
const bracelets = { id: 21, title: "Bracelets", sortOrder: 5 };

const product = (name: string, category: object, subcategory: object | null = null) => ({ name, category, subcategory });

describe("sortBySubcategory", () => {
  it("orders by subcategory within each category, keeping the category order", () => {
    const sorted = sortBySubcategory([
      product("A tote", bags, totes),
      product("B loose bag", bags),
      product("C backpack", bags, backpacks),
      product("D tote", bags, totes),
      product("E bracelet", jewelry, bracelets),
      product("F ring", jewelry, rings),
    ]);
    expect(sorted.map((p) => p.name)).toEqual([
      "C backpack",
      "A tote",
      "D tote",
      "B loose bag",
      "F ring",
      "E bracelet",
    ]);
  });
});
