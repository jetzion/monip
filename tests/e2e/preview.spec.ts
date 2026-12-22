import { expect, test } from "@playwright/test";

import { publishedProducts } from "./published-content";

test("preview requires an admin login", async ({ request }) => {
  const [{ slug }] = await publishedProducts(request);
  const response = await request.get(`/preview?path=/products/${slug}`, {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(401);
});

test("preview refuses unsafe redirect paths", async ({ request }) => {
  for (const path of ["//evil.example", "https://evil.example", "/products?x=1"]) {
    const response = await request.get(`/preview?path=${encodeURIComponent(path)}`, {
      maxRedirects: 0,
    });
    expect(response.status(), path).toBe(400);
  }
});

test("public pages show no preview banner", async ({ page, request }) => {
  const [{ name, slug }] = await publishedProducts(request);
  await page.goto(`/products/${slug}`);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText("Preview mode.")).toHaveCount(0);
});
