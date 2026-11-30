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

test.beforeAll(() => {
  users("create", PASSWORD);
});

test.afterAll(async ({ request }) => {
  const login = await request.post("/api/users/login", { data: { email: ADMIN, password: PASSWORD } });
  const headers = { Authorization: `JWT ${((await login.json()) as { token: string }).token}` };
  // Autosave may have stored a draft while typing.
  await request.delete("/api/products?where[slug][like]=e2e-slug&draft=true", { headers });
  users("delete");
});

test("the product slug follows the name until the editor changes it", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");

  await page.goto("/admin/collections/products/create");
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
