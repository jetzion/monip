import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "categories";
const ADMIN = `e2e-${USER_SET}-admin@example.com`;
const PASSWORD = randomBytes(12).toString("hex");
// Desktop rows hold 8 tags, so 9 make the row scroll whatever the database holds.
const TITLES = Array.from({ length: 9 }, (_, i) => `e2e Category ${i + 1}`);

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

let headers: Record<string, string>;
const created: { id: number; slug: string }[] = [];

test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 1280, height: 900 } });

test.beforeAll(async ({ request }) => {
  users("create", PASSWORD);
  const login = await request.post("/api/users/login", { data: { email: ADMIN, password: PASSWORD } });
  headers = { Authorization: `JWT ${((await login.json()) as { token: string }).token}` };
  // Sorted last, so the last ones start out of view.
  for (const title of TITLES) {
    const response = await request.post("/api/categories", { headers, data: { title, sortOrder: 9999 } });
    expect(response.ok()).toBe(true);
    created.push(((await response.json()) as { doc: { id: number; slug: string } }).doc);
  }
});

test.afterAll(async ({ request }) => {
  for (const { id } of created) await request.delete(`/api/categories/${id}`, { headers });
  users("delete");
});

const list = (page: Page) => page.getByRole("list", { name: "Categories" });

const band = (page: Page) => page.locator("section.header-band");

test("category tags sit in a bar under the banner, uncut, and scroll with the arrows", async ({ page }) => {
  await page.goto("/products");
  const bandBox = (await band(page).boundingBox())!;
  const listBox = (await list(page).boundingBox())!;
  expect(listBox.y).toBeGreaterThanOrEqual(bandBox.y + bandBox.height);

  // Tags take their natural width, so no name is cut off.
  for (const link of await list(page).getByRole("link").all()) {
    expect(await link.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }

  const previous = page.getByRole("button", { name: "Previous categories" });
  const next = page.getByRole("button", { name: "Next categories" });
  // An arrow shows only at an end with more tags to see.
  await expect(next).toBeVisible();
  await expect(previous).toBeHidden();
  const first = (await list(page).getByRole("listitem").first().boundingBox())!;
  expect(Math.abs(first.x - (await page.getByRole("heading", { level: 1 }).boundingBox())!.x)).toBeLessThan(2);
  const last = list(page).getByRole("link", { name: TITLES.at(-1) });
  await expect(last).not.toBeInViewport({ ratio: 1 });

  // Each click scrolls by most of the row; the test tags need at most one more row.
  await next.click();
  await expect(previous).toBeVisible();
  await expect(last).toBeInViewport({ ratio: 1 });
  await expect(next).toBeHidden();
});

test("the tag bar stays below the site header while the catalog scrolls", async ({ page }) => {
  await page.goto("/products");
  await page.mouse.wheel(0, 1500);
  await expect(async () => {
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1000);
    const header = (await page.locator("header.site-header").boundingBox())!;
    const listBox = (await list(page).boundingBox())!;
    expect(listBox.y).toBeGreaterThanOrEqual(header.y + header.height);
    expect(listBox.y).toBeLessThan(header.y + header.height + 40);
  }).toPass();
});

test("the selected category is scrolled into view on load", async ({ page }) => {
  await page.goto(`/products?category=${created.at(-1)!.slug}`);
  const link = list(page).getByRole("link", { name: TITLES.at(-1) });
  await expect(link).toHaveAttribute("aria-current", "page");
  await expect(link).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Next categories" })).toBeHidden();
});

test("service tags sit in a bar under the banner; arrows hidden when they fit", async ({ page }) => {
  await page.goto("/services");
  const services = page.getByRole("list", { name: "Services" });
  const bandBox = (await band(page).boundingBox())!;
  expect((await services.boundingBox())!.y).toBeGreaterThanOrEqual(bandBox.y + bandBox.height);
  const fits = await services.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
  await expect(page.getByRole("button", { name: "Next services" })).toBeVisible({ visible: !fits });
  // Jump links land below the header and the bar.
  await services.getByRole("link").nth(2).click();
  const heading = page.getByRole("heading", { level: 2 }).nth(2);
  await expect(async () => {
    const barBottom = (await page.locator(".tag-bar").boundingBox())!;
    expect((await heading.boundingBox())!.y).toBeGreaterThan(barBottom.y + barBottom.height);
  }).toPass();
});
