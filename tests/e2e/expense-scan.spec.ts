import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { Document, Page as PdfPage, renderToBuffer, Text } from "@react-pdf/renderer";
import { createElement } from "react";
import sharp from "sharp";

// The AI is a stand-in (tests/e2e/fake-openrouter.mjs): photos read as one meal, PDFs as nothing.
// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "scan";
const PASSWORD = randomBytes(12).toString("hex");
const REPORTS = "/api/expense-reports";
const SCAN = "/api/receipts/scan";
const ROLES = ["admin", "trainer", "employee", "supervisor", "editor"] as const;
type Role = (typeof ROLES)[number];
type Report = { id: number; number: string; claimedTotal: number; lines: { merchant: string; needsCheck: boolean; receipts: number[]; items: { description: string; amount: number }[] }[] };

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

const headers = {} as Record<Role, Record<string, string>>;
let photo: { name: string; mimeType: string; buffer: Buffer };

const newReport = async (request: APIRequestContext, role: Role) => {
  const response = await request.post(`${REPORTS}?depth=0`, { headers: headers[role], data: { purpose: "E2E scan", period: "month", month: "2026-12" } });
  return ((await response.json()) as { doc: Report }).doc;
};
const getReport = async (request: APIRequestContext, id: number) => (await (await request.get(`${REPORTS}/${id}?depth=0`, { headers: headers.admin })).json()) as Report;
const link = (request: APIRequestContext, role: Role, id: number) => request.post(`${REPORTS}/${id}/scan-link`, { headers: headers[role] });
const tokenFor = async (request: APIRequestContext, role: Role, id: number) => ((await (await link(request, role, id)).json()) as { url: string }).url.split("#")[1];
const send = (request: APIRequestContext, token: string, file = photo) => request.post(SCAN, { headers: { "x-scan-token": token }, multipart: { file } });
const accessible = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).include("main, .expense-page").analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(", ")}`)).toEqual([]);
};

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  users("create", PASSWORD);
  for (const role of ROLES) {
    const response = await request.post("/api/users/login", { data: { email: `e2e-${USER_SET}-${role}@example.com`, password: PASSWORD } });
    headers[role] = { Authorization: `JWT ${((await response.json()) as { token: string }).token}` };
  }
  const buffer = await sharp({ create: { width: 300, height: 500, channels: 3, background: "#fff" } }).jpeg().toBuffer();
  photo = { name: "e2e-scan.jpg", mimeType: "image/jpeg", buffer };
});

// Deleting the accounts deletes their reports and receipts.
test.afterAll(() => {
  users("delete");
});

test("receipts added on the computer and from a phone are read into expenses with their items", async ({ page, browser, request }) => {
  const { id, number } = await newReport(request, "employee");
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(`e2e-${USER_SET}-employee@example.com`);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");
  await page.goto(`/admin/collections/expense-reports/${id}`);

  await page.getByLabel("Receipts to add").setInputFiles(photo);
  await expect(page.getByText("Added. Check what was read with Edit.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ocean Grill Read by AI, not checked" })).toBeVisible();
  const items = page.getByRole("table", { name: "Items: Ocean Grill" });
  await expect(items.getByRole("row", { name: "Grilled fish 40.13" })).toBeVisible();
  await expect(items.getByRole("row", { name: "Tip 7.00" })).toBeVisible();

  // Saving the form is the person's check; a difference from the items is pointed out.
  await page.getByRole("button", { name: "Edit Ocean Grill" }).click();
  await page.getByLabel("Amount", { exact: true }).fill("50");
  await expect(page.getByText("The items add up to USD 47.13, not 50.00.")).toBeVisible();
  await accessible(page);
  await page.getByLabel("Amount", { exact: true }).fill("47.13");
  await page.getByRole("button", { name: "Save expense" }).click();
  await expect(page.getByText("Read by AI, not checked")).toHaveCount(0);

  const answer = page.waitForResponse((response) => response.url().endsWith("/scan-link"));
  await page.getByRole("button", { name: "Scan with phone" }).click();
  const token = ((await (await answer).json()) as { url: string }).url.split("#")[1];
  await expect(page.getByRole("img", { name: "QR code to open on your phone" })).toBeVisible();
  await accessible(page);

  // A phone that is not signed in.
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await phone.goto(`/scan#${token}`);
  await expect(phone.getByText(`For expense report ${number}.`)).toBeVisible();
  await phone.getByLabel("Photo of a receipt").setInputFiles(photo);
  await expect(phone.getByText("$47.13")).toBeVisible();
  await accessible(phone);
  await phone.context().close();

  // It appears on the computer without reloading.
  await expect(page.getByRole("heading", { name: /^Ocean Grill/ })).toHaveCount(2, { timeout: 10_000 });
});

test("the form is filled in from its receipt; canceling keeps nothing", async ({ page, request }) => {
  const { id } = await newReport(request, "trainer");
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(`e2e-${USER_SET}-trainer@example.com`);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");
  await page.goto(`/admin/collections/expense-reports/${id}`);
  await page.getByRole("button", { name: "Add expense" }).click();
  await page.getByLabel("Receipts", { exact: true }).setInputFiles(photo);
  await expect(page.getByText("Filled in from the receipt.")).toBeVisible();
  await expect(page.getByLabel("Paid to")).toHaveValue("Ocean Grill");
  await expect(page.getByLabel("Date")).toHaveValue("2026-12-18");
  await expect(page.getByLabel("Amount", { exact: true })).toHaveValue("47.13");
  await expect(page.getByLabel("Item 1", { exact: true })).toHaveValue("Grilled fish");

  const removed = page.waitForResponse((response) => response.request().method() === "DELETE" && response.url().includes("/api/receipts/"));
  await page.getByRole("button", { name: "Cancel" }).click();
  expect((await removed).ok()).toBe(true);
  expect((await getReport(request, id)).lines).toEqual([]);
});

test("a receipt that cannot be read is still added, to fill in by hand", async ({ request }) => {
  const { id } = await newReport(request, "employee");
  const buffer = await renderToBuffer(createElement(Document, null, createElement(PdfPage, null, createElement(Text, null, "?"))));
  const response = await send(request, await tokenFor(request, "employee", id), { name: "e2e-scan.pdf", mimeType: "application/pdf", buffer });
  expect(response.status()).toBe(201);
  expect(await response.json()).toEqual({ reading: null });
  expect((await getReport(request, id)).lines).toMatchObject([{ merchant: null, needsCheck: false, receipts: [expect.any(Number)] }]);
});

test("receipts sent at the same moment are all kept", async ({ request }) => {
  const { id } = await newReport(request, "employee");
  const token = await tokenFor(request, "employee", id);
  const answers = await Promise.all(Array.from({ length: 5 }, () => send(request, token)));
  expect(answers.map((answer) => answer.status())).toEqual(Array(5).fill(201));
  const report = await getReport(request, id);
  expect(new Set(report.lines.flatMap((line) => line.receipts)).size).toBe(5);
  expect(report.claimedTotal).toBe(235.65);
});

test("only people who can change a report get its code, and a code does nothing else", async ({ request }) => {
  const { id } = await newReport(request, "employee");
  for (const role of ["trainer", "supervisor", "editor"] as const) expect((await link(request, role, id)).ok(), role).toBe(false);
  expect((await link(request, "admin", id)).ok()).toBe(true);

  const token = await tokenFor(request, "employee", id);
  const { id: other } = await newReport(request, "trainer");
  const [user, , ...rest] = token.split(".");
  for (const bad of ["", "x", [user, other, ...rest].join("."), `${token.slice(0, -2)}AA`]) expect((await send(request, bad)).status(), bad).toBe(401);

  // It is not a sign-in: no report, receipt, or account opens with it.
  for (const path of [`${REPORTS}/${id}`, "/api/receipts", "/api/users"]) {
    expect((await request.get(path, { headers: { "x-scan-token": token, Authorization: `JWT ${token}` } })).ok(), path).toBe(false);
  }
  const html = { name: "e2e-scan.html", mimeType: "text/html", buffer: Buffer.from("<script>alert(1)</script>") };
  expect((await send(request, token, html)).ok()).toBe(false);
  expect((await getReport(request, id)).lines).toEqual([]);
});

test("a code stops working once the report is submitted, and nothing is left behind", async ({ request }) => {
  const { id } = await newReport(request, "employee");
  const token = await tokenFor(request, "employee", id);
  expect((await send(request, token)).status()).toBe(201);
  // A meal while traveling needs its place, which is not on the receipt.
  const meal = { ...(await getReport(request, id)).lines[0], place: "Somewhere else" };
  expect((await request.post(`${REPORTS}/${id}/put-line`, { headers: headers.employee, data: { line: meal } })).ok()).toBe(true);
  expect((await request.post(`${REPORTS}/${id}/submit`, { headers: headers.employee, data: { comment: "Same meal as in the other tests" } })).ok()).toBe(true);
  const count = async () => ((await (await request.get("/api/receipts?limit=0", { headers: headers.employee })).json()) as { totalDocs: number }).totalDocs;
  const before = await count();
  expect((await send(request, token)).status()).toBe(400);
  expect(await count()).toBe(before);
  const line = { merchant: "Late" };
  expect((await request.post(`${REPORTS}/${id}/put-line`, { headers: headers.employee, data: { line } })).ok()).toBe(false);
  // Nor can anyone read another person's receipt, or change their expenses.
  const receipt = (await getReport(request, id)).lines[0].receipts[0];
  expect((await request.post(`/api/receipts/${receipt}/read`, { headers: headers.trainer })).ok()).toBe(false);
  expect((await request.post(`${REPORTS}/${id}/put-line`, { headers: headers.trainer, data: { line } })).ok()).toBe(false);
});
