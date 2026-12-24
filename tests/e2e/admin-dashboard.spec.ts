import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "dashboard";
const ADMIN = `e2e-${USER_SET}-admin@example.com`;
const EDITOR = `e2e-${USER_SET}-editor@example.com`;
const TRAINER = `e2e-${USER_SET}-trainer@example.com`;
const PASSWORD = randomBytes(12).toString("hex");

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

const login = async (page: Page, email: string) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");
};

const overview = (page: Page) => page.locator(".dashboard-overview");
const tileLabels = (page: Page) => overview(page).locator(".dashboard-overview__label");

test.beforeAll(() => {
  users("create", PASSWORD);
});

test.afterAll(() => {
  users("delete");
});

test("admins see every count, and a count opens its list", async ({ page }) => {
  await login(page, ADMIN);
  await expect(overview(page).getByRole("heading", { name: "Welcome back, E2E" })).toBeVisible();
  await expect(tileLabels(page)).toHaveText(["Inquiries, last 30 days", "Published products", "Product drafts", "Training, next 30 days", "Expenses to review"]);

  const published = (await (await page.request.get("/api/products?where[_status][equals]=published&limit=0")).json()) as { totalDocs: number };
  const tile = overview(page).getByRole("link", { name: /Published products/ });
  await expect(tile.locator(".dashboard-overview__value")).toHaveText(String(published.totalDocs));
  await tile.click();
  await page.waitForURL(/\/admin\/collections\/products\?/);
  await expect(page.locator(".status-pill--published").first()).toBeVisible();
  await expect(page.locator(".yes-no").first()).toBeVisible();
});

test("editors see content counts and recent edits, not inquiries or training", async ({ page }) => {
  await login(page, EDITOR);
  await expect(tileLabels(page)).toHaveText(["Published products", "Product drafts"]);
  await expect(overview(page).getByRole("link", { name: "Add product" })).toBeVisible();

  const recent = overview(page).getByRole("heading", { name: "Recently edited" }).locator("..").getByRole("link");
  await expect(recent.first()).toBeVisible();
  await recent.first().click();
  await page.waitForURL(/\/admin\/collections\/[a-z-]+\/\d+/);
});

test("trainers see training and their expenses only", async ({ page }) => {
  await login(page, TRAINER);
  await expect(tileLabels(page)).toHaveText(["Training, next 30 days", "Expense reports to finish"]);
  await expect(overview(page).getByRole("link", { name: "Schedule training" })).toBeVisible();
  await expect(overview(page).getByRole("link", { name: "Add product" })).toHaveCount(0);
  await expect(overview(page).getByRole("heading", { name: "Recently edited" })).toHaveCount(0);
});

test("the left menu's Dashboard link returns to the dashboard and marks it", async ({ page }) => {
  await login(page, EDITOR);
  await page.goto("/admin/collections/products");
  // A new account starts with the menu closed.
  // Payload also opens it once the saved preference loads, and a click at that moment closes it again.
  const openMenu = page.getByRole("button", { name: "Open Menu" }).first();
  await expect(async () => {
    if (await openMenu.isVisible()) await openMenu.click();
    await expect(page.locator(".template-default--nav-open")).toBeVisible({ timeout: 1000 });
  }).toPass();
  const link = page.locator("nav").getByRole("link", { name: "Dashboard" });
  await expect(link).not.toHaveAttribute("aria-current", "page");
  await link.click();
  await page.waitForURL(/\/admin$/);
  await expect(overview(page).getByRole("heading", { name: "Welcome back, E2E" })).toBeVisible();
  await expect(page.locator("nav").getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
});

test("the left menu highlights the current page, or the one it belongs to", async ({ page }) => {
  await login(page, ADMIN);
  for (const [path, current] of [
    ["/admin", "nav-dashboard"],
    ["/admin/collections/products", "nav-products"],
    ["/admin/collections/training-sessions", "nav-training-sessions"],
    ["/admin/training-report", "nav-training-sessions"],
    ["/admin/training-planner", "nav-training-sessions"],
    ["/admin/training-preferences", "nav-training-sessions"],
    ["/admin/collections/expense-reports", "nav-expense-reports"],
    ["/admin/expense-summary", "nav-expense-reports"],
    ["/admin/globals/expense-policy", "nav-global-expense-policy"],
    ["/admin/collections/users", "nav-users"],
  ]) {
    await page.goto(path);
    const highlighted = () =>
      page.locator(".nav .nav__link").evaluateAll((links) => links.filter((link) => getComputedStyle(link).backgroundColor !== "rgba(0, 0, 0, 0)").map(({ id }) => id));
    await expect.poll(highlighted, path).toEqual([current]);
  }
  for (const theme of ["light", "dark"]) {
    await page.evaluate((name) => document.documentElement.setAttribute("data-theme", name), theme);
    const { violations } = await new AxeBuilder({ page }).include(".nav").withRules(["color-contrast"]).analyze();
    expect(violations.map((violation) => violation.id), theme).toEqual([]);
  }
});
