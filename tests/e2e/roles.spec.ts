import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "roles";
const email = (role: string) => `e2e-${USER_SET}-${role}@example.com`;
const PASSWORD = randomBytes(12).toString("hex");
const RUN = randomBytes(3).toString("hex");

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

type Headers = Record<string, string>;

const auth = async (request: APIRequestContext, role: string): Promise<Headers> => {
  const response = await request.post("/api/users/login", { data: { email: email(role), password: PASSWORD } });
  return { Authorization: `JWT ${((await response.json()) as { token: string }).token}` };
};

const login = async (page: Page, role: string) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email(role));
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");
};

const PREFS = "/api/globals/training-preferences";

let admin: Headers;
let supervisor: Headers;
let employee: Headers;
let trainer: Headers;
let trainerId: number;
let cruiseId: number;
let sailing: { id: number; arrival: string | null };
let port: { id: number; flightFare?: number | null };

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  users("create", PASSWORD);
  [admin, supervisor, employee, trainer] = await Promise.all(["admin", "supervisor", "employee", "trainer"].map((role) => auth(request, role)));
  const created = await request.post("/api/trainers", { headers: admin, data: { firstName: "E2E", lastName: `Roles ${RUN}` } });
  trainerId = ((await created.json()) as { doc: { id: number } }).doc.id;
  sailing = ((await (await request.get("/api/cruise-sailings?limit=1&depth=0", { headers: admin })).json()) as { docs: (typeof sailing)[] }).docs[0];
  cruiseId = sailing.id;
  port = ((await (await request.get("/api/port-time-zones?limit=1", { headers: admin })).json()) as { docs: (typeof port)[] }).docs[0];
});

test.afterAll(async ({ request }) => {
  await request.delete(`/api/training-sessions?where[trainer][equals]=${trainerId}`, { headers: admin });
  await request.delete(`/api/trainers/${trainerId}`, { headers: admin });
  users("delete");
});

test("supervisors see the training data, and change sessions and preferences only", async ({ request }) => {
  for (const path of [
    "/api/training-sessions",
    "/api/cruise-sailings?limit=1",
    "/api/trainers",
    "/api/port-time-zones?limit=1",
    "/api/globals/training-costs",
    "/api/globals/expense-policy",
    PREFS,
    "/api/globals/training-plan",
  ]) {
    expect((await request.get(path, { headers: supervisor })).status(), path).toBe(200);
  }

  // Schedules training for any trainer.
  const session = await request.post("/api/training-sessions", {
    headers: supervisor,
    data: { cruise: cruiseId, trainer: trainerId, type: "online", date: "2031-03-04T12:00:00.000Z", startTime: "09:00", timeZone: "Europe/Rome", durationHours: "2" },
  });
  expect(session.ok(), await session.text()).toBe(true);
  const sessionId = ((await session.json()) as { doc: { id: number } }).doc.id;
  expect((await request.patch(`/api/training-sessions/${sessionId}`, { headers: supervisor, data: { startTime: "10:00" } })).ok()).toBe(true);
  expect((await request.delete(`/api/training-sessions/${sessionId}`, { headers: supervisor })).ok()).toBe(true);

  // Changes Training preferences (saved back unchanged).
  const preferences = (await (await request.get(PREFS, { headers: admin })).json()) as { ships?: string[]; ports?: string[] };
  const saved = await request.post(PREFS, { headers: supervisor, data: { ships: preferences.ships ?? [], ports: preferences.ports ?? [] } });
  expect(saved.ok(), await saved.text()).toBe(true);
});

test("supervisors cannot change users, roles, the website, or training settings", async ({ request }) => {
  // Users: only their own account.
  const listed = (await (await request.get("/api/users", { headers: supervisor })).json()) as { docs: { email: string }[] };
  expect(listed.docs.map((user) => user.email)).toEqual([email("supervisor")]);
  expect((await request.post("/api/users", { headers: supervisor, data: { email: `e2e-roles-new-${RUN}@example.com`, password: PASSWORD, role: "admin" } })).status()).toBe(403);
  const me = ((await (await request.get("/api/users/me", { headers: supervisor })).json()) as { user: { id: number } }).user;
  await request.patch(`/api/users/${me.id}`, { headers: supervisor, data: { role: "admin" } });
  const after = ((await (await request.get(`/api/users/${me.id}`, { headers: admin })).json()) as { role: string }).role;
  expect(after).toBe("supervisor");

  // Website content.
  expect((await request.post("/api/pages", { headers: supervisor, data: { title: "No access" } })).status()).toBe(403);
  expect((await request.post("/api/products", { headers: supervisor, data: { name: "No access" } })).status()).toBe(403);
  expect((await request.post("/api/globals/home", { headers: supervisor, data: {} })).status()).toBe(403);

  // Cruise Fleet Schedule, Trainers, Port time zones, Training planning costs: view only.
  expect((await request.patch(`/api/cruise-sailings/${sailing.id}`, { headers: supervisor, data: { arrival: "06:00" } })).status()).toBe(403);
  expect((await request.post("/api/cruise-sailings/import", { headers: supervisor })).status()).toBe(403);
  expect((await request.post("/api/trainers", { headers: supervisor, data: { firstName: "No", lastName: "Access" } })).status()).toBe(403);
  expect((await request.delete(`/api/trainers/${trainerId}`, { headers: supervisor })).status()).toBe(403);
  expect((await request.patch(`/api/port-time-zones/${port.id}`, { headers: supervisor, data: { flightFare: 1 } })).status()).toBe(403);
  expect((await request.post("/api/globals/training-costs", { headers: supervisor, data: { carRentalPerDay: 1 } })).status()).toBe(403);

  // Nothing changed.
  const check = (await (await request.get(`/api/cruise-sailings/${sailing.id}?depth=0`, { headers: admin })).json()) as typeof sailing;
  expect(check.arrival).toBe(sailing.arrival);
  const portCheck = (await (await request.get(`/api/port-time-zones/${port.id}`, { headers: admin })).json()) as typeof port;
  expect(portCheck.flightFare ?? null).toBe(port.flightFare ?? null);
});

test("employees reach nothing but their own account", async ({ request }) => {
  for (const path of [
    "/api/training-sessions",
    "/api/cruise-sailings?limit=1",
    "/api/trainers",
    "/api/port-time-zones?limit=1",
    "/api/globals/training-costs",
    "/api/globals/expense-policy",
    PREFS,
    "/api/globals/training-plan",
    "/api/inquiries",
  ]) {
    expect((await request.get(path, { headers: employee })).status(), path).toBe(403);
  }
  expect((await request.get("/api/training-sessions/report?from=2031-01-01&to=2031-01-31", { headers: employee })).status()).toBe(403);
  expect((await request.post("/api/pages", { headers: employee, data: { title: "No access" } })).status()).toBe(403);
  const listed = (await (await request.get("/api/users", { headers: employee })).json()) as { docs: { email: string }[] };
  expect(listed.docs.map((user) => user.email)).toEqual([email("employee")]);
  // Drafts stay hidden: only published products are listed.
  const drafts = (await (await request.get("/api/products?draft=true&where[_status][equals]=draft&limit=1", { headers: employee })).json()) as { docs: unknown[] };
  expect(drafts.docs).toHaveLength(0);
});

test("trainers view Training preferences but cannot change them", async ({ page, request }) => {
  expect((await request.get(PREFS, { headers: trainer })).ok()).toBe(true);
  expect((await request.post(PREFS, { headers: trainer, data: { ships: [], ports: [] } })).status()).toBe(403);

  await login(page, "trainer");
  await page.goto("/admin/training-preferences");
  await expect(page.getByText("Admins and supervisors change them.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save preferences" })).toHaveCount(0);
  const boxes = page.locator(".training-preferences input[type=checkbox]");
  if ((await boxes.count()) > 0) await expect(boxes.first()).toBeDisabled();
});

test("the admin shows supervisors the training tools with Costs, and no website", async ({ page }) => {
  await login(page, "supervisor");
  const nav = page.locator("nav").first();
  await expect(nav.getByRole("link", { name: "Training Schedule" })).toBeVisible();
  for (const name of ["Pages", "Products", "Media", "Users", "Inquiries"]) {
    await expect(nav.getByRole("link", { name, exact: true })).toHaveCount(0);
  }
  await expect(page.getByRole("link", { name: "Add product" })).toHaveCount(0);

  await page.goto("/admin/training-preferences");
  await expect(page.getByRole("button", { name: "Save preferences" })).toBeVisible();
  await page.goto("/admin/globals/training-costs");
  await expect(page.getByRole("link", { name: "Costs", exact: true })).toBeVisible();
  await expect(page.locator(".training-nav, main").getByRole("link", { name: "Expense policy" }).first()).toBeVisible();
});

test("the admin shows employees no website or training pages", async ({ page }) => {
  await login(page, "employee");
  const nav = page.locator("nav").first();
  for (const name of ["Training Schedule", "Pages", "Products", "Media", "Users", "Inquiries"]) {
    await expect(nav.getByRole("link", { name, exact: true })).toHaveCount(0);
  }
  await expect(page.getByRole("link", { name: "Add product" })).toHaveCount(0);
  await page.goto("/admin/training-planner");
  await expect(page.getByText("Only admins, trainers, and supervisors can use the training planner.")).toBeVisible();
  // Their own account still opens, though Users is not in their menu.
  await page.goto("/admin/account");
  await expect(page.getByRole("textbox", { name: /^Email/ })).toHaveValue(email("employee"));
});

test("each person keeps their own plan; a supervisor's plan does not replace an admin's", async ({ request }) => {
  const settings = { from: "2031-03-01", to: "2031-03-31", preset: "balanced", trainers: [trainerId] };
  for (const headers of [admin, supervisor]) {
    const recommended = await request.post("/api/globals/training-plan/recommend", { headers, data: settings });
    expect(recommended.ok(), await recommended.text()).toBe(true);
  }
  type Plans = { docs: { id: number; current: { createdBy: string } | null }[] };
  const adminPlans = (await (await request.get("/api/training-plans?depth=0", { headers: admin })).json()) as Plans;
  const supervisorPlans = (await (await request.get("/api/training-plans?depth=0", { headers: supervisor })).json()) as Plans;
  expect(adminPlans.docs.map((plan) => plan.current?.createdBy)).toEqual([email("admin")]);
  expect(supervisorPlans.docs.map((plan) => plan.current?.createdBy)).toEqual([email("supervisor")]);
  // Nobody opens or changes someone else's plan.
  expect((await request.get(`/api/training-plans/${adminPlans.docs[0].id}`, { headers: supervisor })).ok()).toBe(false);
  expect((await request.patch(`/api/training-plans/${adminPlans.docs[0].id}`, { headers: supervisor, data: { current: null } })).ok()).toBe(false);
  // The old shared plan cannot be written any more.
  expect((await request.post("/api/globals/training-plan", { headers: admin, data: { current: null } })).status()).toBe(403);
  // Employees have no plan at all.
  expect((await request.post("/api/globals/training-plan/recommend", { headers: employee, data: settings })).status()).toBe(403);
});
