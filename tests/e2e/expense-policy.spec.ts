import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser } from "@playwright/test";

// Its own accounts: other specs that need admins may run in parallel workers.
// The policy itself is never changed here: other specs submit reports against it.
const USER_SET = "policy";
const PASSWORD = randomBytes(12).toString("hex");
const REPORTS = "/api/expense-reports";
const POLICY = "/api/globals/expense-policy";
const ROLES = ["admin", "editor", "trainer", "employee", "supervisor"] as const;
type Role = (typeof ROLES)[number];

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

const headers = {} as Record<Role, Record<string, string>>;
const cab = { date: "2027-01-05", category: "taxi", merchant: "Cab", amount: 20 };

const signIn = async (browser: Browser, role: Role, path: string) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(`e2e-${USER_SET}-${role}@example.com`);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");
  await page.goto(path);
  return page;
};

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  users("create", PASSWORD);
  for (const role of ROLES) {
    const response = await request.post("/api/users/login", { data: { email: `e2e-${USER_SET}-${role}@example.com`, password: PASSWORD } });
    headers[role] = { Authorization: `JWT ${((await response.json()) as { token: string }).token}` };
  }
});

// Deleting the accounts deletes their reports.
test.afterAll(() => {
  users("delete");
});

test("admins and supervisors see the policy; only admins may change it", async ({ request }) => {
  for (const role of ["admin", "supervisor"] as const) {
    const response = await request.get(POLICY, { headers: headers[role] });
    expect(await response.json(), role).toMatchObject({ receiptFrom: expect.any(Number), tripMargin: expect.any(Number), submitWithin: expect.any(Number) });
  }
  for (const role of ["trainer", "employee", "editor"] as const) expect((await request.get(POLICY, { headers: headers[role] })).status(), role).toBe(403);
  expect((await request.get(POLICY)).status()).toBe(403);
  for (const role of ["supervisor", "trainer", "employee", "editor"] as const) {
    expect((await request.post(POLICY, { headers: headers[role], data: { submitWithin: 365 } })).status(), role).toBe(403);
  }
});

test("warnings are explained to submit, and the reviewer sees both", async ({ browser, request }) => {
  const create = async (data: object) =>
    ((await (await request.post(`${REPORTS}?depth=0`, { headers: headers.employee, data })).json()) as { doc: { id: number; number: string } }).doc;
  const trip = { purpose: "E2E policy", period: "trip", tripFrom: "2027-01-04", tripTo: "2027-01-08" };
  const other = await create({ ...trip, lines: [cab] });
  const { id } = await create({ ...trip, lines: [cab, { ...cab, merchant: "Early bus", date: "2026-11-01" }] });

  const refused = await request.post(`${REPORTS}/${id}/submit`, { headers: headers.employee, data: {} });
  expect(refused.status()).toBe(400);
  expect(await refused.text()).toContain("Explain the warnings");

  const page = await signIn(browser, "employee", `/admin/collections/expense-reports/${id}`);
  await expect(page.getByRole("heading", { name: "2 warnings" })).toBeVisible();
  await expect(page.getByText(`Possible duplicate: also on ${other.number}.`)).toBeVisible();
  await expect(page.getByText("The date is outside the trip.")).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include(".expense-page").analyze();
  expect(violations.map((violation) => violation.id)).toEqual([]);
  await page.getByLabel("Explain the warnings").fill("Booked early; two cabs that day.");
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Submitted$/ })).toBeVisible();
  await page.context().close();

  // The other report is a draft, which a supervisor may not know about.
  const review = await signIn(browser, "supervisor", `/admin/collections/expense-reports/${id}`);
  const warnings = review.getByRole("region", { name: "1 warning" });
  await expect(warnings.getByText("Booked early; two cabs that day.")).toBeVisible();
  await expect(review.getByText("The date is outside the trip.")).toBeVisible();
  await expect(review.getByText(other.number)).toHaveCount(0);
  // Expenses has its own section in the left menu.
  await review.goto("/admin/globals/expense-policy");
  const group = review.locator("#nav-group-Expenses");
  for (const name of ["Expense reports", "Expense policy"]) await expect(group.getByText(name, { exact: true })).toHaveCount(1);
  await expect(review.locator("#nav-group-Training").getByText(/Expense/)).toHaveCount(0);
  await review.context().close();
});

test("a report without warnings needs no explanation", async ({ browser, request }) => {
  const data = { purpose: "E2E policy", period: "trip", tripFrom: "2027-01-04", tripTo: "2027-01-08", lines: [{ ...cab, merchant: "Train" }] };
  const { doc } = (await (await request.post(`${REPORTS}?depth=0`, { headers: headers.trainer, data })).json()) as { doc: { id: number } };
  const page = await signIn(browser, "trainer", `/admin/collections/expense-reports/${doc.id}`);
  await expect(page.getByRole("button", { name: "Submit report" })).toBeVisible();
  await expect(page.getByLabel("Explain the warnings")).toHaveCount(0);
  await page.context().close();
  expect((await request.post(`${REPORTS}/${doc.id}/submit`, { headers: headers.trainer, data: {} })).ok()).toBe(true);
});

test("a message about what is missing names the expense, and goes once it is fixed", async ({ browser, request }) => {
  const data = { purpose: "E2E policy", period: "month", month: "2026-12", lines: [{ ...cab, merchant: "Gift shop", date: "2026-12-20", category: null }] };
  const { doc } = (await (await request.post(`${REPORTS}?depth=0`, { headers: headers.employee, data })).json()) as { doc: { id: number } };
  const page = await signIn(browser, "employee", `/admin/collections/expense-reports/${doc.id}`);
  const problem = page.locator(".expense-actions").getByRole("alert");
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(problem).toHaveText("Gift shop: add the category.");
  await page.getByRole("button", { name: "Edit Gift shop" }).click();
  await page.getByLabel("Category").selectOption({ label: "Stationery" });
  await page.getByRole("button", { name: "Save expense" }).click();
  await expect(page.getByText(/Stationery/)).toBeVisible();
  await expect(problem).toHaveCount(0);
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Submitted$/ })).toBeVisible();
  await page.context().close();
});
