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

test("a trip is compared with its training's estimate; well above it is a warning", async ({ browser, request }) => {
  const idOf = async (response: { json(): Promise<unknown> }) => ((await response.json()) as { doc: { id: number } }).doc.id;
  const found = await request.get("/api/cruise-sailings?limit=1&depth=0&sort=-startDate&where[startPort][equals]=Miami, Florida&where[arrival][exists]=true&where[departure][exists]=true", { headers: headers.admin });
  const cruise = ((await found.json()) as { docs: { id: number; startDate: string }[] }).docs[0];
  const day = cruise.startDate.slice(0, 10);
  const account = ((await (await request.get("/api/users/me", { headers: headers.trainer })).json()) as { user: { id: number } }).user.id;
  const trainer = await idOf(await request.post("/api/trainers", { headers: headers.admin, data: { firstName: "E2E", lastName: "Policy" } }));
  let session: number | undefined;
  try {
    expect((await request.patch(`/api/users/${account}`, { headers: headers.admin, data: { trainer } })).ok()).toBe(true);
    const created = await request.post("/api/training-sessions", {
      headers: headers.admin,
      data: {
        cruise: cruise.id,
        trainer,
        type: "departureDay",
        travel: { departureCity: "Orlando, Florida", departureDate: `${day}T12:00:00.000Z`, returnDate: `${day}T12:00:00.000Z`, rideshare: true },
        estimate: { lines: [{ item: "rideshare", label: "Rideshare", detail: "2 trips", amount: 80, source: "Entered" }], acknowledgedAt: new Date().toISOString() },
      },
    });
    expect(created.status(), await created.text()).toBe(201);
    session = await idOf(created);

    const lines = [
      { ...cab, date: day, merchant: "Airport cab", amount: 100, paidWith: "companyCard", missingReceiptReason: "Lost" },
      { ...cab, date: day, merchant: "Garage", category: "parking", amount: 12 },
    ];
    // Twice the usual hotel rate at the port, where one is set.
    const zones = (await (await request.get("/api/port-time-zones?limit=1&where[port][equals]=Miami, Florida", { headers: headers.admin })).json()) as { docs: { hotelPerNight?: number }[] };
    const costs = (await (await request.get("/api/globals/training-costs", { headers: headers.admin })).json()) as { night?: number };
    const usual = zones.docs[0]?.hotelPerNight || costs.night;
    if (usual) lines.push({ ...cab, date: day, category: "lodging", merchant: "Hotel", amount: usual * 2, nights: 1, missingReceiptReason: "Lost" } as never);
    const trip = { purpose: "E2E policy", period: "trip", tripFrom: day, tripTo: day, lines };
    const id = await idOf(await request.post(`${REPORTS}?depth=0`, { headers: headers.trainer, data: trip }));
    const path = `/admin/collections/expense-reports/${id}`;
    const page = await signIn(browser, "trainer", path);
    await expect(page.getByText("To compare this trip with its estimated cost")).toBeVisible();
    await page.getByRole("button", { name: "Edit details" }).click();
    await page.locator(".expense-page").getByRole("checkbox").first().check();
    await page.getByRole("button", { name: "Save details" }).click();

    const table = page.getByRole("table", { name: "Compared with the estimate" });
    await expect(table.getByRole("row", { name: "Taxi or rideshare" })).toContainText("$80.00$100.00+$20.00 (25% over)");
    await expect(table.getByRole("row", { name: "Everything else" })).toContainText("No estimate$12.00");
    await expect(page.getByText("Taxi or rideshare: $100.00 claimed, more than 20% above the estimate of $80.00.")).toBeVisible();
    if (usual) await expect(page.getByText(/a night, more than \d+% above the usual .* in Miami, Florida/)).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    const { violations } = await new AxeBuilder({ page }).include(".expense-page").analyze();
    expect(violations.map((violation) => violation.id)).toEqual([]);
    await page.context().close();

    const refused = await request.post(`${REPORTS}/${id}/submit`, { headers: headers.trainer, data: {} });
    expect(await refused.text()).toContain("Explain the warnings");
    expect((await request.post(`${REPORTS}/${id}/submit`, { headers: headers.trainer, data: { comment: "Storm" } })).ok()).toBe(true);
    expect((await request.post(`${REPORTS}/${id}/approve`, { headers: headers.supervisor, data: {} })).ok()).toBe(true);
    const review = await signIn(browser, "supervisor", path);
    await expect(review.getByRole("columnheader", { name: "Approved" })).toBeVisible();
    await review.context().close();
  } finally {
    if (session) await request.delete(`/api/training-sessions/${session}`, { headers: headers.admin });
    await request.patch(`/api/users/${account}`, { headers: headers.admin, data: { trainer: null } });
    await request.delete(`/api/trainers/${trainer}`, { headers: headers.admin });
  }
});

test("mileage and meal allowances are worked out from the policy's rates", async ({ browser, request }) => {
  const policy = (await (await request.get(POLICY, { headers: headers.admin })).json()) as { mealRates: { place: string; from: string; daily: number }[]; mileageRates: { from: string; rate: number }[] };
  const date = "2026-11-03";
  const inForce = <T extends { from: string }>(rows: T[]) => rows.filter(({ from }) => from.slice(0, 10) <= date).sort((a, b) => b.from.localeCompare(a.from))[0];
  const { place, daily } = inForce(policy.mealRates);
  const drive = Math.round(inForce(policy.mileageRates).rate * 5000) / 100;

  // Whatever amount is sent, the server works out its own.
  const lines = [{ date: "2026-11-02", category: "perDiem", place, amount: 999, paidWith: "companyCard" }];
  const created = await request.post(`${REPORTS}?depth=0`, { headers: headers.employee, data: { purpose: "E2E policy", period: "trip", tripFrom: "2026-11-02", tripTo: "2026-11-05", lines } });
  const { doc } = (await created.json()) as { doc: { id: number; claimedTotal: number; reimbursableTotal: number } };
  expect(doc).toMatchObject({ claimedTotal: daily * 0.75, reimbursableTotal: daily * 0.75 });

  const page = await signIn(browser, "employee", `/admin/collections/expense-reports/${doc.id}`);
  const expense = page.locator(".expense-line");
  await expect(expense.getByText("First or last day of travel (75%)")).toBeVisible();

  const add = async (category: string) => {
    await page.getByRole("button", { name: "Add expense" }).click();
    await page.getByLabel("Date").fill(date);
    await page.getByLabel("Category").selectOption({ label: category });
  };
  const isAccessible = async () => {
    const { violations } = await new AxeBuilder({ page }).include(".expense-page").analyze();
    expect(violations.map((violation) => violation.id)).toEqual([]);
  };
  await add("Mileage");
  await expect(page.getByLabel("Paid to")).toHaveCount(0);
  await page.getByLabel("Drove from").fill("Office");
  await page.getByLabel("Drove to").fill("Port");
  await page.getByLabel("Miles").fill("50");
  await page.getByLabel("Business purpose").fill("Training");
  await expect(page.getByRole("group", { name: "Amount" })).toContainText(`$${drive.toFixed(2)}`);
  await isAccessible();
  await page.getByRole("button", { name: "Save expense" }).click();
  await expect(expense.filter({ hasText: "Office to Port" })).toContainText(`50 milesTraining$${drive.toFixed(2)}`);

  await add("Daily meal allowance (per diem)");
  await page.getByLabel("Place").selectOption(place);
  await expect(page.getByRole("group", { name: "Amount" })).toContainText(`$${daily.toFixed(2)}`);
  await isAccessible();
  await page.getByRole("button", { name: "Save expense" }).click();
  await expect(expense).toHaveCount(3);

  await add("Business meal");
  await page.getByLabel("Paid to").fill("Bistro");
  await page.getByLabel("Amount", { exact: true }).fill("40");
  // The page refreshes only after Submit is refused: the reason must still be shown.
  await page.route(`**/expense-reports/${doc.id}?_rsc=*`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.getByRole("button", { name: "Save expense" }).click();
  await page.getByRole("button", { name: "Submit report" }).click();
  await expect(page.locator(".expense-actions").getByRole("alert")).toHaveText("Bistro: add the people present, business purpose.");
  await expect(expense).toHaveCount(4);
  await expect(page.locator(".expense-actions").getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Edit Bistro" }).click();
  await page.getByLabel("Who was there").fill("Ana, Acme");
  await page.getByLabel("Business purpose").fill("Contract");
  await page.getByRole("button", { name: "Save expense" }).click();
  await expect(expense.filter({ hasText: "Bistro" })).toContainText("With Ana, Acme");
  await page.context().close();
  // This trip may be long past; the reason it is late is all that is left to say.
  expect((await request.post(`${REPORTS}/${doc.id}/submit`, { headers: headers.employee, data: { comment: "Late" } })).ok()).toBe(true);
});

test("who is emailed is set on the policy, and only the scheduler starts reminders", async ({ browser, request }) => {
  expect((await request.post("/api/expense-reminders", { headers: headers.admin, data: {} })).status()).toBe(400);
  expect((await request.get("/api/expense-reminders", { headers: headers.admin })).status()).toBe(405);
  const page = await signIn(browser, "supervisor", "/admin/globals/expense-policy");
  for (const name of ["Reports to review", "Supervisors' reports to review", "Decisions and payments", "Reminder after a trip"]) {
    await expect(page.getByRole("checkbox", { name, exact: true }), name).toBeDisabled();
  }
  await page.context().close();
});
