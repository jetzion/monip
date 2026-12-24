import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { PDFDocument } from "@cantoo/pdf-lib";
import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import ExcelJS from "exceljs";
import sharp from "sharp";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "exports";
const PASSWORD = randomBytes(12).toString("hex");
const REPORTS = "/api/expense-reports";
const ROLES = ["admin", "editor", "trainer", "employee", "supervisor"] as const;
type Role = (typeof ROLES)[number];

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

const headers = {} as Record<Role, Record<string, string>>;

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

const EXPORT = `${REPORTS}/export?from=2031-02-01&to=2031-02-28`;
let id = 0;
let number = "";

const upload = async (request: APIRequestContext, name: string, mimeType: string, buffer: Buffer) => {
  const response = await request.post("/api/receipts", { headers: headers.employee, multipart: { file: { name, mimeType, buffer }, _payload: "{}" } });
  expect(response.status(), await response.text()).toBe(201);
  return ((await response.json()) as { doc: { id: number } }).doc.id;
};
/** The exported expenses of this spec's report, by column. */
const exported = async (request: APIRequestContext, role: Role, query = "") => {
  const response = await request.get(EXPORT + query, { headers: headers[role] });
  expect(response.status(), await response.text()).toBe(200);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(new Uint8Array(await response.body()).buffer);
  const [titles, ...rows] = workbook.getWorksheet("Expenses")!.getSheetValues().filter(Boolean).map((row) => (row as unknown[]).slice(1));
  return rows.map((row) => Object.fromEntries(titles.map((title, index) => [title, row[index]]))).filter((row) => row.Report === number);
};

test("a report downloads as one PDF with its receipts", async ({ request }) => {
  const photo = await sharp({ create: { width: 900, height: 1600, channels: 3, background: "#dde3f0" } }).jpeg().toBuffer();
  const invoice = await PDFDocument.create();
  invoice.addPage();
  invoice.addPage();
  // Nobody can open this one without its password: its page says so.
  const locked = await PDFDocument.create();
  locked.addPage();
  locked.encrypt({ userPassword: randomBytes(8).toString("hex") });
  const receipts = [
    await upload(request, "e2e-photo.jpg", "image/jpeg", photo),
    await upload(request, "e2e-invoice.pdf", "application/pdf", Buffer.from(await invoice.save())),
    await upload(request, "e2e-locked.pdf", "application/pdf", Buffer.from(await locked.save())),
    await upload(request, "e2e-last.jpg", "image/jpeg", photo),
  ];
  const lines = [
    { date: "2031-02-03", category: "taxi", merchant: "E2E Čab", amount: 20, receipts: receipts.slice(0, 3) },
    { date: "2031-02-04", category: "software", merchant: "E2E Vendor", amount: 50, paidWith: "companyCard", receipts: receipts.slice(3) },
  ];
  const created = await request.post(`${REPORTS}?depth=0`, { headers: headers.employee, data: { purpose: "E2E exports", period: "month", month: "2031-02", lines } });
  ({ id, number } = ((await created.json()) as { doc: { id: number; number: string } }).doc);

  const response = await request.get(`${REPORTS}/${id}/pdf`, { headers: headers.employee });
  expect(response.status(), await response.text()).toBe(200);
  expect(response.headers()["content-disposition"]).toContain(`${number}.pdf`);
  expect(response.headers()["cache-control"]).toContain("no-store");
  // The report, one page per receipt, and the invoice's own two pages after the third page.
  const pdf = await PDFDocument.load(await response.body());
  expect(pdf.getPageCount()).toBe(1 + 4 + 2);
  const heights = pdf.getPages().map((page) => Math.round(page.getHeight()));
  expect(heights).toEqual([792, 792, 792, 842, 842, 792, 792]);

  // A draft is not a supervisor's to open; nor is anyone else's report, or an editor's any.
  for (const role of ["supervisor", "trainer", "editor"] as const) expect((await request.get(`${REPORTS}/${id}/pdf`, { headers: headers[role] })).ok(), role).toBe(false);
  expect((await request.get(`${REPORTS}/${id}/pdf`)).ok()).toBe(false);
});

test("approved expenses are exported to those who can open the report", async ({ browser, request }) => {
  expect(await exported(request, "admin")).toEqual([]);
  expect((await request.post(`${REPORTS}/${id}/submit`, { headers: headers.employee, data: { comment: "E2E" } })).ok()).toBe(true);
  expect((await request.post(`${REPORTS}/${id}/approve`, { headers: headers.supervisor, data: {} })).ok()).toBe(true);

  for (const role of ["admin", "supervisor", "employee"] as const) {
    const rows = await exported(request, role);
    expect(rows, role).toHaveLength(2);
    expect(rows[1], role).toMatchObject({ "Paid to": "E2E Vendor", "Tax category": "Other: software", "Approved (USD)": 50, "To pay back (USD)": 0 });
  }
  expect(await exported(request, "trainer")).toEqual([]);
  expect((await request.get(EXPORT, { headers: headers.editor })).status()).toBe(403);
  expect((await request.get(EXPORT)).status()).toBe(403);
  expect((await request.get(`${REPORTS}/export?from=2031-02-28&to=2031-02-01`, { headers: headers.admin })).status()).toBe(400);

  // By the day it was paid back: not before it is paid.
  expect(await exported(request, "admin", "&by=paid")).toEqual([]);
  expect((await request.post(`${REPORTS}/${id}/pay`, { headers: headers.admin, data: { paidOn: "2031-02-20", method: "Payroll", reference: "E2E-1" } })).ok()).toBe(true);
  expect((await exported(request, "admin", "&by=paid"))[0]).toMatchObject({ Status: "Paid", "Payment reference": "E2E-1" });

  const page = await signIn(browser, "employee", "/admin/collections/expense-reports");
  await page.getByText("Export to Excel", { exact: true }).click();
  await page.getByLabel("First day").fill("2031-03-01");
  await page.getByLabel("Last day").fill("2031-02-01");
  await expect(page.getByText("The last day is before the first.")).toBeVisible();
  await page.getByLabel("First day").fill("2031-02-01");
  const { violations } = await new AxeBuilder({ page }).include(".expense-page").analyze();
  expect(violations.map((violation) => violation.id)).toEqual([]);
  const excel = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download Excel" }).click();
  expect((await excel).suggestedFilename()).toBe("expenses-2031-02-01-to-2031-02-01.xlsx");
  await page.goto(`/admin/collections/expense-reports/${id}`);
  const file = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download PDF" }).click();
  expect((await file).suggestedFilename()).toBe(`${number}.pdf`);
  await page.context().close();
});

test("the summary adds up what each person can open", async ({ browser }) => {
  const path = "/admin/expense-summary?from=2031-02-01&to=2031-02-28";
  const row = (page: Page, table: string, label: string) => page.getByRole("table", { name: table }).getByRole("row").filter({ hasText: label });

  const own = await signIn(browser, "employee", "/admin/collections/expense-reports");
  await own.getByRole("link", { name: "Summary" }).click();
  await own.getByLabel("First day").fill("2031-02-01");
  await own.getByLabel("Last day").fill("2031-02-28");
  await own.getByRole("button", { name: "Show" }).click();
  await expect(row(own, "By category", "Taxi")).toHaveText(/1\$20\.00\$20\.00\$0\.00\$20\.00$/);
  await expect(row(own, "By month", "February 2031")).toHaveText(/2\$70\.00\$70\.00\$50\.00\$20\.00$/);
  await expect(own.getByRole("table", { name: "By person" })).toHaveCount(0);
  const file = own.waitForEvent("download");
  await own.getByRole("link", { name: "Download these expenses as Excel" }).click();
  expect((await file).suggestedFilename()).toBe("expenses-2031-02-01-to-2031-02-28.xlsx");
  await own.goto("/admin/expense-summary?from=2031-02-28&to=2031-02-01");
  await expect(own.getByText("The last day is before the first.")).toBeVisible();
  await own.context().close();

  const reviewer = await signIn(browser, "supervisor", path);
  await expect(row(reviewer, "By person", "E2E employee")).toContainText("$70.00");
  const { violations } = await new AxeBuilder({ page: reviewer }).include(".expense-page").analyze();
  expect(violations.map((violation) => violation.id)).toEqual([]);
  await reviewer.setViewportSize({ width: 390, height: 844 });
  expect(await reviewer.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await reviewer.context().close();

  for (const [role, text] of [["trainer", "No approved or paid expenses in these dates. Try an earlier first day."], ["editor", "Your account does not include expenses."]] as const) {
    const page = await signIn(browser, role, path);
    await expect(page.getByText(text), role).toBeVisible();
    await expect(page.getByRole("table"), role).toHaveCount(0);
    await page.context().close();
  }
});
