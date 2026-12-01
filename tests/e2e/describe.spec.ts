import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import { expect, test } from "@playwright/test";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "describe";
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

test.afterAll(() => {
  users("delete");
});

test("AI description endpoint requires an admin login", async ({ request }) => {
  const response = await request.post("/api/products/describe", { data: { name: "Mug", imageIds: [] } });
  expect(response.status()).toBe(401);
});

test("Write summary with AI fills the Summary from the AI reply", async ({ page }) => {
  // The AI is mocked here: the test checks the form, not the model.
  let sent: { target?: string } = {};
  await page.route("**/api/products/describe", async (route) => {
    sent = route.request().postDataJSON() as { target?: string };
    await route.fulfill({ json: { value: "A sturdy branded tote for everyday use." } });
  });

  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");
  await page.goto("/admin/collections/products/create");

  const summaryButton = page.getByRole("button", { name: "Write summary with AI" });
  await expect(summaryButton).toBeDisabled();
  await expect(page.getByRole("button", { name: "Write description with AI" })).toBeVisible();

  await page.locator("#field-name").fill("E2E tote");
  await summaryButton.click();
  await expect(page.locator("#field-summary")).toHaveValue("A sturdy branded tote for everyday use.");
  await expect(page.getByText("Summary written. Review it, then save.")).toBeVisible();
  expect(sent.target).toBe("summary");
});
