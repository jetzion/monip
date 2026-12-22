import { expect, test } from "@playwright/test";

import { publishedProducts } from "./published-content";

test("robots.txt keeps admin and API out of search engines", async ({ request }) => {
  const body = await (await request.get("/robots.txt")).text();
  expect(body).toContain("Disallow: /admin");
  expect(body).toContain("Disallow: /api");
  expect(body).toContain("/sitemap.xml");
});

test("sitemap lists published products", async ({ request }) => {
  const body = await (await request.get("/sitemap.xml")).text();
  for (const { slug } of await publishedProducts(request)) expect(body).toContain(`/products/${slug}</loc>`);
  expect(body).not.toContain("/admin");
});

test("product pages have a canonical URL and social metadata", async ({ page, request }) => {
  const [{ slug }] = await publishedProducts(request);
  await page.goto(`/products/${slug}`);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    new RegExp(`/products/${slug}$`),
  );
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "MONIP Group");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/api\/media\/file\/.+\.(png|jpe?g|webp)$/);
});

test("the old sustainability page redirects to About", async ({ request }) => {
  const response = await request.get("/project-5", { maxRedirects: 0 });
  expect(response.status()).toBe(308);
  expect(response.headers().location).toBe("/about");
});
