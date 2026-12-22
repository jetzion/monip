import { expect, test, type Page } from "@playwright/test";

import { publishedProducts } from "./published-content";

const cards = (page: Page) => page.getByRole("main").getByRole("article");
const categoryNav = (page: Page) => page.getByRole("navigation", { name: "Product categories" });
const countLabel = (count: number) => `${count} ${count === 1 ? "product" : "products"}`;

test("all products show by default", async ({ page, request }) => {
  const products = await publishedProducts(request);
  await page.goto("/products");
  await expect(cards(page)).toHaveCount(products.length);
  await expect(page.getByRole("status").filter({ hasText: countLabel(products.length) })).toBeVisible();
});

test("filters by category and subcategory", async ({ page, request }) => {
  const products = await publishedProducts(request);
  const { category, subcategory } = products.find((product) => product.subcategory)!;
  const inCategory = products.filter((product) => product.category.id === category.id).length;
  const inSubcategory = products.filter((product) => product.subcategory?.id === subcategory!.id).length;
  await page.goto("/products");
  const categories = categoryNav(page);

  await categories.getByRole("link", { name: category.title, exact: true }).click();
  await expect(page).toHaveURL(`/products?category=${category.slug}`);
  await expect(cards(page)).toHaveCount(inCategory);

  await categories.getByRole("link", { name: subcategory!.title, exact: true }).click();
  await expect(page).toHaveURL(`/products?category=${subcategory!.slug}`);
  await expect(cards(page)).toHaveCount(inSubcategory);
  await expect(
    page.getByRole("status").filter({ hasText: `${countLabel(inSubcategory)} in ${subcategory!.title}` }),
  ).toBeVisible();

  const allSubcategories = categories.getByRole("link", { name: "All subcategories" });
  await expect(allSubcategories).not.toHaveAttribute("aria-current");
  await allSubcategories.click();
  await expect(page).toHaveURL(`/products?category=${category.slug}`);
  await expect(cards(page)).toHaveCount(inCategory);
  await expect(allSubcategories).toHaveAttribute("aria-current", "page");
});

test("searches by keyword and keeps the search when changing category", async ({ page, request }) => {
  const products = await publishedProducts(request);
  const [product] = products;
  const other = products.find(({ category }) => category.id !== product.category.id)!.category;
  await page.goto("/products");
  await page.getByRole("searchbox", { name: "Search products" }).fill(product.name);
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("q") === product.name);
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText(product.name);

  await categoryNav(page).getByRole("link", { name: other.title, exact: true }).click();
  await expect(page).toHaveURL(
    (url) => url.searchParams.get("q") === product.name && url.searchParams.get("category") === other.slug,
  );
  await expect(cards(page)).toHaveCount(0);
});

test("shows a helpful empty state and clears filters", async ({ page, request }) => {
  const products = await publishedProducts(request);
  await page.goto("/products?q=zzzz-no-match");
  await expect(page.getByText("No products match your search.")).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/products$/);
  await expect(cards(page)).toHaveCount(products.length);
});

test("unknown category shows a message instead of an error", async ({ page }) => {
  const response = await page.goto("/products?category=does-not-exist");
  expect(response?.status()).toBe(200);
  await expect(page.getByText("That category does not exist.")).toBeVisible();
});

test("each category collapses and expands its products", async ({ page }) => {
  await page.goto("/products");
  const toggle = page.getByRole("button", { name: /^Show .+ products$/ }).first();
  const products = page.locator(`#${await toggle.getAttribute("aria-controls")}`);
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(products.getByRole("article").first()).toBeVisible();

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(products).toBeHidden();

  await toggle.click();
  await expect(products.getByRole("article").first()).toBeVisible();
});
