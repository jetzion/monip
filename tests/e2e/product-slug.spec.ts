import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import { expect, test } from "@playwright/test";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "slug";
const ADMIN = `e2e-${USER_SET}-admin@example.com`;
const PASSWORD = randomBytes(12).toString("hex");

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

let productId: string;

test.beforeAll(() => {
  users("create", PASSWORD);
});

test.afterAll(async ({ request }) => {
  const login = await request.post("/api/users/login", { data: { email: ADMIN, password: PASSWORD } });
  const headers = { Authorization: `JWT ${((await login.json()) as { token: string }).token}` };
  expect((await request.delete(`/api/products/${productId}`, { headers })).ok()).toBe(true);
  users("delete");
});

test("the product slug follows the name until the editor changes it", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");

  // Opening the page stores a blank draft and moves to its address; it is deleted afterwards.
  await page.goto("/admin/collections/products/create");
  await page.waitForURL(/\/products\/\d+/);
  productId = page.url().match(/\/products\/(\d+)/)![1];
  const name = page.locator("#field-name");
  const slug = page.locator("#field-slug");

  await name.fill("E2E Slug Travel Mug");
  await expect(slug).toHaveValue("e2e-slug-travel-mug");

  await name.fill("E2E Slug Travel Mug 2");
  await expect(slug).toHaveValue("e2e-slug-travel-mug-2");

  // A slug the editor typed is kept when the name changes.
  await slug.fill("e2e-slug-custom");
  await name.fill("E2E Slug Tumbler");
  await expect(slug).toHaveValue("e2e-slug-custom");
});
