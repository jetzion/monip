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
  let sent: { target?: string; aiInstructions?: string } = {};
  await page.route("**/api/products/describe", async (route) => {
    sent = route.request().postDataJSON() as typeof sent;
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
  await page.getByLabel("AI additional instructions").fill("Stress the reinforced handles.");
  await summaryButton.click();
  await expect(page.locator("#field-summary")).toHaveValue("A sturdy branded tote for everyday use.");
  await expect(page.getByText("Summary written. Review it, then save.")).toBeVisible();
  expect(sent.target).toBe("summary");
  expect(sent.aiInstructions).toBe("Stress the reinforced handles.");

  // Autosave created a draft on the create page; remove it.
  const id = page.url().match(/\/products\/(\d+)/)?.[1];
  if (id) expect((await page.request.delete(`/api/products/${id}`)).ok()).toBe(true);
});

test("publishing a product clears its AI additional instructions", async ({ request }) => {
  const login = await request.post("/api/users/login", { data: { email: ADMIN, password: PASSWORD } });
  expect(login.ok()).toBe(true);
  const [{ docs: media }, { docs: categories }] = await Promise.all([
    (await request.get("/api/media?limit=1&depth=0")).json(),
    (await request.get("/api/categories?limit=1&depth=0&where[parent][exists]=false")).json(),
  ]);

  const created = await request.post("/api/products?draft=true", {
    data: { name: `E2E instructions ${Date.now()}`, aiInstructions: "Stress the handles.", _status: "draft" },
  });
  const { doc } = await created.json();
  try {
    expect(doc.aiInstructions).toBe("Stress the handles.");
    const published = await request.patch(`/api/products/${doc.id}`, {
      data: { summary: "E2E summary.", primaryImage: media[0].id, category: categories[0].id, _status: "published" },
    });
    expect(published.ok()).toBe(true);
    expect((await published.json()).doc.aiInstructions).toBeNull();
  } finally {
    await request.delete(`/api/products/${doc.id}`);
  }
});

test("To lower lower-cases the product name but keeps client names, and the editor can change it after", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");
  const { docs } = await (await page.request.get("/api/clients?limit=1&depth=0&draft=true")).json();
  const client: string = docs[0].name;

  await page.goto("/admin/collections/products/create");
  const name = page.locator("#field-name");
  await name.fill(`CANVAS Tote Bag For ${client.toUpperCase()} With USB`);
  await page.getByRole("button", { name: "To lower" }).click();
  await expect(name).toHaveValue(`Canvas tote bag for ${client} with USB`);
  await expect(page.locator("#field-slug")).toHaveValue(/^canvas-tote-bag-for-/);

  await name.fill("Canvas Tote");
  await expect(name).toHaveValue("Canvas Tote");

  const id = page.url().match(/\/products\/(\d+)/)?.[1];
  if (id) expect((await page.request.delete(`/api/products/${id}`)).ok()).toBe(true);
});
