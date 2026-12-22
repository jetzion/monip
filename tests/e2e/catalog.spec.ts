import { expect, test } from "@playwright/test";

import { publishedProducts } from "./published-content";

test("visitor browses the catalog and opens a product", async ({ page, request }) => {
  const [{ name, slug }] = await publishedProducts(request);
  await page.goto("/products");
  await expect(page.getByRole("heading", { level: 1, name: "Products" })).toBeVisible();

  await page.getByRole("main").getByRole("link", { name, exact: true }).click();
  await expect(page).toHaveURL(`/products/${slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
});

test("unknown product shows the not-found page", async ({ page }) => {
  const response = await page.goto("/products/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});
