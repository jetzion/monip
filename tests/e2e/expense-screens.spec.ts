import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "screens";
const PASSWORD = randomBytes(12).toString("hex");
const LIST = "/admin/collections/expense-reports";
const PHONE = { width: 390, height: 844 };
type Role = "admin" | "editor" | "trainer" | "employee" | "supervisor";

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

/** A page signed in as this role, in its own browser session. */
async function signIn(browser: Browser, role: Role, viewport?: typeof PHONE): Promise<Page> {
  const page = await (await browser.newContext({ viewport })).newPage();
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(`e2e-${USER_SET}-${role}@example.com`);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");
  return page;
}

const accessible = async (page: Page) => {
  // A button that was just enabled fades to its colors; halfway, its contrast is too low.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map(({ finished }) => finished)));
  const { violations } = await new AxeBuilder({ page }).include(".expense-page").analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(", ")}`)).toEqual([]);
};
const fitsWidth = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

let reportUrl: string;
// Other specs have an "E2E employee" and reports too: this one's are found by number and account.
let reportNumber: string;
let employeeId: number;

test.describe.configure({ mode: "serial" });

test.beforeAll(() => {
  users("create", PASSWORD);
});

// Deleting the accounts deletes their reports and receipts.
test.afterAll(() => {
  users("delete");
});

test("on a phone, an employee starts a report and adds an expense with a large photo", async ({ browser }) => {
  const page = await signIn(browser, "employee", PHONE);
  await page.getByRole("link", { name: "New expense report", exact: true }).click();
  await page.getByLabel("From", { exact: true }).fill("2027-01-04");
  await page.getByLabel("To", { exact: true }).fill("2027-01-08");
  await page.getByLabel("Purpose").fill("Client visit in Miami");
  await accessible(page);
  await fitsWidth(page);
  await page.getByRole("button", { name: "Start report" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^EXP-\d{4}-\d{4} Draft$/ })).toBeVisible();
  reportUrl = new URL(page.url()).pathname;
  const saved = await page.request.get(`/api/expense-reports/${reportUrl.split("/").pop()}?depth=0`);
  ({ number: reportNumber, claimant: employeeId } = (await saved.json()) as { number: string; claimant: number });

  await page.getByRole("button", { name: "Add expense" }).click();
  // Submitting now would lose what is typed.
  await expect(page.getByRole("button", { name: "Submit report" })).toBeHidden();
  await page.getByLabel("Date").fill("2027-01-04");
  await page.getByLabel("Category").selectOption({ label: "Hotel or lodging" });
  await page.getByLabel("Paid to").fill("Hilton Miami");
  await page.getByLabel("Nights").fill("1");
  await page.getByLabel("Amount", { exact: true }).fill("180.50");
  await expect(page.getByLabel("Why is there no receipt?")).toBeVisible();

  // Random noise does not compress: about 20 MB, far above what the server accepts.
  const [width, height] = [3000, 2300];
  const photo = await sharp(randomBytes(width * height * 3), { raw: { width, height, channels: 3 } }).png().toBuffer();
  expect(photo.length).toBeGreaterThan(15_000_000);
  const upload = page.waitForRequest((request) => request.url().endsWith("/api/receipts"));
  await page.getByLabel("Receipts", { exact: true }).setInputFiles({ name: "e2e-screens.png", mimeType: "image/png", buffer: photo });
  await expect(page.getByLabel("Why is there no receipt?")).toBeHidden();
  expect(Number((await (await upload).allHeaders())["content-length"])).toBeLessThan(4_500_000);
  // The amount was already typed, so the receipt is not read over it.
  await expect(page.getByRole("button", { name: "Save expense" })).toBeEnabled();
  await expect(page.getByLabel("Paid to")).toHaveValue("Hilton Miami");
  await accessible(page);
  await fitsWidth(page);
  await page.getByRole("button", { name: "Save expense" }).click();

  await expect(page.getByText("Expense saved.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hilton Miami" })).toBeVisible();
  const thumbnail = page.getByRole("link", { name: /^Open receipt/ }).locator("img");
  // Receipts, and the whole list, fold away; adding stays possible.
  await page.getByText("1 receipt", { exact: true }).click();
  await expect(thumbnail).toBeHidden();
  await page.getByText("1 receipt", { exact: true }).click();
  await page.getByText("1 expense", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Hilton Miami" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Add expense" })).toBeVisible();
  await page.getByText("1 expense", { exact: true }).click();
  await thumbnail.scrollIntoViewIfNeeded();
  await expect.poll(() => thumbnail.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await accessible(page);
  await fitsWidth(page);
  await page.context().close();
});

test("an expense in another currency is edited; one added elsewhere meanwhile stays; one is removed", async ({ browser }) => {
  const page = await signIn(browser, "employee");
  await page.goto(reportUrl);
  await page.getByRole("button", { name: "Add expense" }).click();
  await page.getByLabel("Date").fill("2027-01-05");
  await page.getByLabel("Category").selectOption({ label: "Taxi or rideshare" });
  await page.getByLabel("Paid to").fill("Taxi");
  await page.getByLabel("Amount", { exact: true }).fill("20");
  await page.getByLabel("Currency").selectOption("EUR");
  await page.getByLabel("Amount in USD").fill("22.40");

  // Another tab adds an expense while this form is open.
  const other = await page.context().newPage();
  await other.goto(reportUrl);
  await other.getByRole("button", { name: "Add expense" }).click();
  await other.getByLabel("Paid to").fill("Other tab");
  await other.getByRole("button", { name: "Save expense" }).click();
  await expect(other.getByText("Expense saved.")).toBeVisible();
  await other.close();

  await page.getByRole("button", { name: "Save expense" }).click();
  await expect(page.getByText("EUR 20.00 ($22.40)")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Other tab" })).toBeVisible();

  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Remove Other tab" }).click();
  await expect(page.getByText("Expense removed.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Other tab" })).toBeHidden();
  await page.context().close();
});

test("submitting names what is missing, then locks the report", async ({ browser }) => {
  const page = await signIn(browser, "employee");
  await page.goto(reportUrl);
  await page.getByRole("button", { name: "Edit details" }).click();
  await page.getByLabel("Purpose").fill("");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("No purpose yet")).toBeVisible();
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page.locator(".expense-actions").getByRole("alert")).toHaveText("Add the purpose.");

  await page.getByRole("button", { name: "Edit details" }).click();
  await page.getByLabel("Purpose").fill("Client visit in Miami");
  await page.getByRole("button", { name: "Save details" }).click();
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Submitted$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Withdraw" })).toBeVisible();
  for (const name of ["Edit details", "Add expense", "Edit Hilton Miami", "Approve", "Delete report"]) {
    await expect(page.getByRole("button", { name, exact: true }), name).toBeHidden();
  }
  await page.context().close();
});

test("a supervisor finds it from the dashboard and approves less than claimed", async ({ browser }) => {
  const page = await signIn(browser, "supervisor");
  await page.getByRole("link", { name: /Expenses to review/ }).click();
  await page.getByLabel("Person").selectOption(String(employeeId));
  await page.waitForURL(/claimant=/);
  await accessible(page);
  await page.getByRole("link", { name: reportNumber }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Submitted$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark as paid" })).toBeHidden();

  await page.getByText("Approve less than claimed").click();
  await page.getByLabel("Hilton Miami").fill("150");
  await accessible(page);
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.locator(".expense-actions").getByRole("alert")).toHaveText("Say why an amount was reduced.");
  await page.getByLabel(/^Comment/).fill("Hotel limit");
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Approved$/ })).toBeVisible();
  await expect(page.getByText("Approved: $150.00")).toBeVisible();
  await expect(page.getByText("Hotel limit")).toBeVisible();
  await page.context().close();
});

test("an admin marks it as paid", async ({ browser }) => {
  const page = await signIn(browser, "admin");
  await page.goto(reportUrl);
  await expect(page.getByText("To pay back: $172.40")).toBeVisible();
  await page.getByLabel("Paid by").fill("Payroll");
  await page.getByLabel("Reference").fill("PR-7");
  await accessible(page);
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Mark as paid" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Paid$/ })).toBeVisible();
  await expect(page.getByText(/Payroll, PR-7/)).toBeVisible();
  // Only deleting is left, for admins.
  await expect(page.locator(".expense-actions").getByRole("button")).toHaveText(["Delete report"]);
  await page.context().close();
});

test("a trainer's session fills in the trip; an admin starts a report for someone else", async ({ browser }) => {
  const admin = await signIn(browser, "admin");
  const api = admin.request;
  const idOf = async (response: { json(): Promise<unknown> }) => ((await response.json()) as { doc: { id: number } }).doc.id;
  const first = async (path: string) => ((await (await api.get(path)).json()) as { docs: { id: number }[] }).docs[0].id;
  const trainer = await idOf(await api.post("/api/trainers", { data: { firstName: "E2E", lastName: "Screens" } }));
  const account = await first(`/api/users?where[email][equals]=e2e-${USER_SET}-trainer@example.com`);
  let session: number | undefined;
  try {
    expect((await api.patch(`/api/users/${account}`, { data: { trainer } })).ok()).toBe(true);
    const cruise = await first("/api/cruise-sailings?limit=1&depth=0");
    session = await idOf(
      await api.post("/api/training-sessions", {
        data: { cruise, trainer, type: "online", date: "2031-03-04", startTime: "09:00", timeZone: "America/New_York", durationHours: "2" },
      }),
    );

    const page = await signIn(browser, "trainer");
    await page.goto(`${LIST}/create`);
    await page.getByRole("checkbox", { name: /4 Mar 2031/ }).check();
    await expect(page.getByLabel("From", { exact: true })).toHaveValue("2031-03-04");
    await expect(page.getByLabel("To", { exact: true })).toHaveValue("2031-03-04");
    await expect(page.getByLabel("Purpose")).not.toHaveValue("");
    await page.getByRole("button", { name: "Start report" }).click();
    await expect(page.getByText("4 Mar 2031 to 4 Mar 2031")).toBeVisible();
    await expect(page.locator(".training-details dt", { hasText: "Training" })).toBeVisible();
    await page.context().close();

    await admin.goto(`${LIST}/create`);
    await admin.getByLabel("For", { exact: true }).selectOption(String(employeeId));
    await admin.getByLabel("Covers").selectOption("month");
    await admin.getByLabel("Month", { exact: true }).fill("2027-02");
    await admin.getByRole("button", { name: "Start report" }).click();
    await expect(admin.getByText("February 2027")).toBeVisible();
    await expect(admin.locator(".expense-page").getByText("E2E employee")).toBeVisible();
  } finally {
    if (session) await api.delete(`/api/training-sessions/${session}`);
    await api.patch(`/api/users/${account}`, { data: { trainer: null } });
    await api.delete(`/api/trainers/${trainer}`);
    await admin.context().close();
  }
});

test("the list fits a phone, and editors have no Expenses", async ({ browser }) => {
  const employee = await signIn(browser, "employee", PHONE);
  await employee.goto(LIST);
  await expect(employee.getByRole("link", { name: /^EXP-/ })).toHaveCount(2);
  await expect(employee.getByLabel("Person")).toBeHidden();
  await accessible(employee);
  await fitsWidth(employee);
  await employee.context().close();

  const editor = await signIn(browser, "editor");
  await expect(editor.locator("nav").getByRole("link", { name: "Expense reports" })).toHaveCount(0);
  await editor.goto(reportUrl);
  await expect(editor.getByText("Hilton Miami")).toHaveCount(0);
  await editor.goto(LIST);
  await expect(editor.getByRole("link", { name: "New report" })).toHaveCount(0);
  await editor.context().close();
});
