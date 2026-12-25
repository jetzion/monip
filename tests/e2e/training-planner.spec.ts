import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "plan";
const ADMIN = `e2e-${USER_SET}-admin@example.com`;
const EDITOR = `e2e-${USER_SET}-editor@example.com`;
const PASSWORD = randomBytes(12).toString("hex");
const RUN = randomBytes(3).toString("hex");
const SHIPS = [`E2E Planner Alpha ${RUN}`, `E2E Planner Beta ${RUN}`];
const PLAN = "/api/globals/training-plan";
// Each person's plan is a Training plans record they own; this spec's admin has its own.
const PLANS = "/api/training-plans";

/** The admin's own stored plan record (Training plans). */
const ownPlan = async (request: APIRequestContext) =>
  ((await (await request.get(`${PLANS}?depth=0`, { headers: admin })).json()) as { docs: { id: number; current: Record<string, unknown> | null }[] }).docs[0];

/** Replaces the admin's own stored plan. */
const storePlan = async (request: APIRequestContext, current: Record<string, unknown>) => {
  const record = await ownPlan(request);
  expect((await request.patch(`${PLANS}/${record.id}`, { headers: admin, data: { current } })).ok()).toBe(true);
};

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

const auth = async (request: APIRequestContext, email: string) => {
  const response = await request.post("/api/users/login", { data: { email, password: PASSWORD } });
  return { Authorization: `JWT ${((await response.json()) as { token: string }).token}` };
};

let admin: Record<string, string>;
const trainerIds: number[] = [];
// No real sailings this far ahead, so the plan holds only the test ships. Only this
// spec's trainers (filled in beforeAll): other specs' test trainers may exist meanwhile.
const SETTINGS = { from: "2030-03-01", to: "2030-03-31", preset: "balanced", trainers: trainerIds };
const sailingIds: number[] = [];

const sessionsOf = async (request: APIRequestContext) => {
  const response = await request.get(`/api/training-sessions?depth=0&limit=50&where[trainer][in]=${trainerIds.join(",")}`, { headers: admin });
  return ((await response.json()) as { docs: { id: number; cruise: number; startsAt: string }[] }).docs;
};

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  users("create", PASSWORD);
  admin = await auth(request, ADMIN);
  const port = ((await (await request.get("/api/port-time-zones?depth=0&where[port][equals]=Miami, Florida", { headers: admin })).json()) as {
    docs: { id: number }[];
  }).docs[0];
  // Two trainers based in Miami, so they beat any real trainer who would have to travel.
  for (const name of ["One", "Two"]) {
    const created = await request.post("/api/trainers", {
      headers: admin,
      data: { firstName: "E2E", lastName: `Planner ${name} ${RUN}`, homeBase: port.id },
    });
    trainerIds.push(((await created.json()) as { doc: { id: number } }).doc.id);
  }
  // Both ships sail from Miami on 10 March; Alpha sails again on 17 March.
  for (const [ship, day] of [[SHIPS[0], "10"], [SHIPS[1], "10"], [SHIPS[0], "17"]]) {
    const created = await request.post("/api/cruise-sailings", {
      headers: admin,
      data: {
        cruiseLine: "E2E Line",
        ship,
        startDate: `2030-03-${day}T12:00:00.000Z`,
        endDate: `2030-03-${Number(day) + 4}T12:00:00.000Z`,
        startPort: "Miami, Florida",
        endPort: "Miami, Florida",
        arrival: "07:00",
        departure: "16:00",
      },
    });
    sailingIds.push(((await created.json()) as { doc: { id: number } }).doc.id);
  }
});

test.afterAll(async ({ request }) => {
  for (const session of await sessionsOf(request)) await request.delete(`/api/training-sessions/${session.id}`, { headers: admin });
  for (const id of sailingIds) await request.delete(`/api/cruise-sailings/${id}`, { headers: admin });
  for (const id of trainerIds) await request.delete(`/api/trainers/${id}`, { headers: admin });
  await request.post(`${PLAN}/clear`, { headers: admin });
  users("delete");
});

// The page's AI calls are mocked so no OpenRouter request is made (the API tests below never reach the AI).
test.beforeEach(async ({ page }) => {
  await page.route("**/api/globals/training-plan/summarize", (route) => route.fulfill({ json: { summary: "Mock summary" } }));
  // Travel prices come from Firecrawl (its key is empty in e2e runs).
  await page.route("**/api/globals/training-plan/prices", (route) => route.fulfill({ json: { remaining: 0 } }));
  await page.route("**/api/globals/training-plan/interpret", (route) => route.fulfill({ status: 503, json: { error: "Not mocked." } }));
});

const login = async (page: Page, email: string) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");
};

/** Opens Plan settings, which starts collapsed once there is a plan. */
const openSettings = async (page: Page) => {
  const toggle = page.getByRole("button", { name: "Plan settings" });
  if ((await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
};

test("editors cannot plan or accept", async ({ page, request, playwright, baseURL }) => {
  const editor = await auth(request, EDITOR);
  expect((await request.post(`${PLAN}/recommend`, { headers: editor, data: SETTINGS })).status()).toBe(403);
  expect((await request.post(`${PLAN}/accept`, { headers: editor, data: { proposals: [0], moves: [] } })).status()).toBe(403);
  expect((await request.post(`${PLAN}/prices`, { headers: editor })).status()).toBe(403);
  // A fresh context: `request` keeps the cookie from the logins above.
  const anonymous = await playwright.request.newContext({ baseURL });
  expect((await anonymous.post(`${PLAN}/recommend`, { data: SETTINGS })).status()).toBe(401);
  await anonymous.dispose();
  expect((await request.get(PLAN, { headers: editor })).status()).toBe(403);
  await login(page, EDITOR);
  await page.goto("/admin/training-planner");
  await expect(page.getByText("Only admins, trainers, and supervisors can use the training planner.")).toBeVisible();
});

test("explains invalid settings", async ({ request }) => {
  const response = await request.post(`${PLAN}/recommend`, { headers: admin, data: { ...SETTINGS, to: "2030-07-31" } });
  expect(response.status()).toBe(400);
  expect(await response.json()).toEqual({ error: "Choose at most 92 days (about three months)." });
});

test("filters the proposed sessions by trainer", async ({ page, request }) => {
  expect((await request.post(`${PLAN}/recommend`, { headers: admin, data: SETTINGS })).ok()).toBe(true);
  await login(page, ADMIN);
  await page.goto("/admin/training-planner");
  const sessions = page.getByRole("region", { name: "Proposed sessions" });
  const rows = sessions.locator("tbody tr");
  // Same day, same port: one ship for each trainer.
  await expect(rows).toHaveCount(2);
  // The filter sits left of Accept selected and starts on All trainers.
  const filter = (await sessions.locator(".training-planner__filter").boundingBox())!;
  const accept = (await sessions.getByRole("button", { name: /Accept selected/ }).boundingBox())!;
  expect(filter.x + filter.width).toBeLessThanOrEqual(accept.x);
  expect(Math.abs(filter.y + filter.height / 2 - (accept.y + accept.height / 2))).toBeLessThan(10);
  await expect(sessions.locator(".training-planner__filter .rs__single-value")).toHaveText("All trainers");

  await page.locator("#planner-filter-trainer").fill(`E2E Planner One ${RUN}`);
  await page.keyboard.press("Enter");
  await expect(sessions.locator(".rs__single-value .color-dot-label__dot")).toBeVisible();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText(`E2E Planner One ${RUN}`);

  // Tick all ticks only the rows shown; the tick stays when All trainers is chosen again.
  await sessions.getByRole("checkbox", { name: "Tick all sessions" }).check();
  await expect(page.getByRole("button", { name: "Accept selected (1)" })).toBeVisible();
  await page.locator("#planner-filter-trainer").fill("All trainers");
  await page.keyboard.press("Enter");
  await expect(rows).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Accept selected (1)" })).toBeVisible();
  await expect(sessions.getByRole("checkbox", { name: "Tick all sessions" })).not.toBeChecked();
});

test("shows ticked sessions on the mini calendars", async ({ page, request }) => {
  expect((await request.post(`${PLAN}/recommend`, { headers: admin, data: SETTINGS })).ok()).toBe(true);
  await login(page, ADMIN);
  await page.goto("/admin/training-planner");
  // With a plan, Plan settings starts closed and opens and closes from its title.
  const toggle = page.getByRole("button", { name: "Plan settings" });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("button", { name: "Suggest a new plan with these settings" })).toBeHidden();
  await toggle.click();
  await expect(page.getByRole("button", { name: "Suggest a new plan with these settings" })).toBeVisible();
  await toggle.click();
  await expect(page.getByRole("button", { name: "Suggest a new plan with these settings" })).toBeHidden();

  const calendars = page.getByRole("region", { name: "Calendar view" });
  const sessions = page.getByRole("region", { name: "Proposed sessions" });
  await expect(page.getByRole("region", { name: "Plan summary" })).toContainText("Trainer days");
  // Plan summary and Calendar view start open and close and open again from their titles.
  for (const [title, inside] of [
    ["Plan summary", page.getByText("Trainer days")],
    ["Calendar view", calendars.getByRole("heading", { name: "March 2030" })],
  ] as const) {
    const panelToggle = page.getByRole("button", { name: title });
    await expect(panelToggle).toHaveAttribute("aria-expanded", "true");
    await panelToggle.click();
    await expect(inside).toBeHidden();
    await panelToggle.click();
    await expect(inside).toBeVisible();
  }
  await expect(calendars.getByRole("heading", { level: 4 })).toHaveText(["March 2030", "April 2030", "May 2030", "June 2030"]);
  // Both proposals are on 10 March, faint until ticked.
  await expect(calendars.locator("button.training-mini__line.is-proposed")).toHaveCount(2);

  const alpha = sessions.getByRole("row", { name: new RegExp(SHIPS[0]) });
  const trainer = (await alpha.innerText()).includes(`Planner One ${RUN}`) ? "One" : "Two";
  await alpha.getByRole("checkbox").check();
  await expect(alpha).toHaveClass(/is-selected/);
  const line = calendars.locator("button.training-mini__line.is-selected");
  await expect(line).toHaveCount(1);
  await expect(line).toHaveAccessibleName(new RegExp(`10 Mar 2030.*E2E Planner ${trainer} ${RUN}.*${SHIPS[0]}`));
  await expect(calendars.getByRole("listitem")).toContainText([`E2E Planner ${trainer} ${RUN}`]);

  // A ticked row hidden by the filter is counted; clicking its line shows it again.
  await page.locator("#planner-filter-trainer").fill(`E2E Planner ${trainer === "One" ? "Two" : "One"} ${RUN}`);
  await page.keyboard.press("Enter");
  await expect(alpha).toHaveCount(0);
  await expect(sessions.getByText("1 ticked session is hidden by the trainer filter.")).toBeVisible();
  await line.click();
  await expect(alpha.getByRole("checkbox")).toBeFocused();
  await expect(sessions.locator(".training-planner__filter .rs__single-value")).toHaveText("All trainers");
});

test("recommends a plan, accepts part of it, and replaces it on request", async ({ page, request }) => {
  expect((await request.post(`${PLAN}/recommend`, { headers: admin, data: SETTINGS })).ok()).toBe(true);
  await login(page, ADMIN);
  await page.goto("/admin/collections/training-sessions");
  await page.getByRole("navigation", { name: "Training" }).getByRole("link", { name: "Planner" }).click();

  await expect(page.getByRole("heading", { name: "Balanced plan for cruises starting 1 Mar 2030 – 31 Mar 2030" })).toBeVisible();
  await expect(page.getByText("2 of 2 plannable ships planned: 2 departure day, 0 onboarding, 0 online.")).toBeVisible();
  const sessions = page.getByRole("region", { name: "Proposed sessions" });
  await expect(sessions.getByRole("columnheader", { name: "Embarkation port" })).toBeVisible();
  // The buttons share the title's line, on the right.
  const title = (await sessions.getByRole("heading", { name: "Proposed sessions" }).boundingBox())!;
  const clear = (await sessions.getByRole("button", { name: "Clear proposed sessions" }).boundingBox())!;
  expect(Math.abs(clear.y + clear.height / 2 - (title.y + title.height / 2))).toBeLessThan(10);
  expect(clear.x).toBeGreaterThan(title.x + title.width);
  await expect(sessions.getByRole("row", { name: new RegExp(SHIPS[0]) }).getByRole("cell", { name: "Miami, Florida", exact: true })).toBeVisible();
  // Same day, same port: one ship per trainer.
  await expect(sessions.getByRole("row", { name: new RegExp(SHIPS[0]) })).toContainText("Departure day training, 10 Mar 2030, 07:00 – 16:00");
  await expect(sessions.getByRole("row", { name: new RegExp(SHIPS[1]) })).toContainText("home base; not trained before.");

  await sessions.getByRole("checkbox", { name: `Accept session for ${SHIPS[0]} (E2E Line)` }).check();
  await page.getByRole("button", { name: "Accept selected (1)" }).click();
  await expect(sessions.getByRole("row", { name: new RegExp(SHIPS[0]) })).toContainText("Accepted");
  await expect(sessions.getByRole("checkbox", { name: `Accept session for ${SHIPS[0]} (E2E Line)` })).toBeDisabled();
  // The accepted session is now a grey scheduled line; Beta's proposal stays a faint one.
  // Other specs may schedule sessions in these months meanwhile, so count only Alpha's.
  const calendars = page.getByRole("region", { name: "Calendar view" });
  await expect(calendars.locator(`span.training-mini__line.is-scheduled[title*="${SHIPS[0]}"]`)).toHaveCount(1);
  await expect(calendars.locator("button.training-mini__line")).toHaveCount(1);
  const saved = await sessionsOf(request);
  expect(saved).toHaveLength(1);
  expect(saved[0].cruise).toBe(sailingIds[0]);

  // A new plan replaces this one; Alpha is now trained, so only Beta is proposed.
  await openSettings(page);
  await page.getByRole("button", { name: "Suggest a new plan" }).click();
  await expect(page.getByText("1 of 2 plannable ships planned: 1 departure day, 0 onboarding, 0 online.")).toBeVisible();
  await expect(sessions.getByRole("row", { name: new RegExp(SHIPS[1]) })).toBeVisible();
  await expect(sessions.getByRole("row", { name: new RegExp(SHIPS[0]) })).toHaveCount(0);
});

test("edits a proposal before accepting it", async ({ page, request }) => {
  const editor = await auth(request, EDITOR);
  const body = { index: 0, cruise: sailingIds[1], trainer: trainerIds[1], type: "departureDay", save: false };
  expect((await request.post(`${PLAN}/edit`, { headers: editor, data: body })).status()).toBe(403);

  await login(page, ADMIN);
  await page.goto("/admin/training-planner");
  const sessions = page.getByRole("region", { name: "Proposed sessions" });
  const beta = sessions.getByRole("row", { name: new RegExp(SHIPS[1]) }).first();
  const trainerOf = (await beta.innerText()).includes(`Planner One ${RUN}`) ? "One" : "Two";
  const other = trainerOf === "One" ? "Two" : "One";
  await sessions.getByRole("button", { name: `Edit session for ${SHIPS[1]} (E2E Line)` }).click();
  const form = page.getByRole("group", { name: `Change the session for ${SHIPS[1]} (E2E Line)` });
  const choose = async (label: string, option: string) => {
    await form.getByLabel(label, { exact: true }).click();
    await page.getByRole("option", { name: option, exact: true }).click();
  };

  // The other trainer already has Alpha's accepted session on the 10th.
  await choose("Trainer", `E2E Planner ${other} ${RUN}`);
  await expect(form.getByRole("alert")).toContainText(`already has training then: ${SHIPS[0]}`);
  await expect(form.getByRole("button", { name: "Save change" })).toBeDisabled();

  // Online after the ship leaves is allowed, with a warning.
  await choose("Trainer", `E2E Planner ${trainerOf} ${RUN}`);
  await choose("Training type", "Online training");
  await form.getByLabel("Start time (port time)").fill("17:00");
  await expect(form.getByText("Outside the ship's time in port (07:00–16:00).")).toBeVisible();
  await expect(form.getByText("Will be: Online training, 10 Mar 2030, 17:00 – 19:00 (America/New_York).", { exact: false })).toBeVisible();
  await expect(form.getByText("Travel: None, online training")).toBeVisible();
  await form.getByRole("button", { name: "Save anyway" }).click();

  await expect(beta).toContainText("Online training, 10 Mar 2030, 17:00 – 19:00");
  await expect(beta).toContainText("edited by an admin");
  await expect(page.getByText("1 of 2 plannable ships planned: 0 departure day, 0 onboarding, 1 online.")).toBeVisible();
});

test("looks up travel prices online for trips without one, and never uses the rates for them", async ({ page, request }) => {
  expect((await request.post(`${PLAN}/prices`, { headers: admin })).status()).toBe(503);
  const record = await ownPlan(request);
  const original = record.current as { plan: { proposals: { sailing: object; type: string }[] } };
  // Beta leaves from Barcelona instead, so its Miami trainer has to travel.
  const away = structuredClone(original);
  const [first] = away.plan.proposals;
  Object.assign(first, { type: "departureDay", trips: 1, nights: 1, travel: true, cost: null });
  Object.assign(first.sailing, { startPort: "Barcelona, Spain", endPort: "Barcelona, Spain" });
  await storePlan(request, away);

  await login(page, ADMIN);
  await page.goto("/admin/training-planner");
  await expect(page.getByText("1 trip has no complete price found online yet.")).toBeVisible();
  const row = page.getByRole("region", { name: "Proposed sessions" }).getByRole("row", { name: /Barcelona, Spain/ });
  await expect(row).toContainText("Unknown");

  // While the lookup runs, the row and the total say so; nothing found leaves the cost unknown.
  let finish = () => {};
  const finished = new Promise<void>((resolve) => (finish = resolve));
  await page.route("**/api/globals/training-plan/prices", async (route) => {
    await finished;
    await route.fulfill({ json: { remaining: 0 } });
  });
  await page.getByRole("button", { name: "Look up travel prices" }).click();
  await expect(row).toContainText("Looking up…");
  await expect(row).not.toContainText("Unknown");
  finish();
  await expect(row).toContainText("Unknown");
  await storePlan(request, original);
  await page.reload();
  await expect(page.getByRole("button", { name: "Look up travel prices" })).toHaveCount(0);
});

test("asks the AI for a plan from an instruction and shows what it applied", async ({ page, request }) => {
  const editor = await auth(request, EDITOR);
  for (const path of ["interpret", "summarize"]) {
    expect((await request.post(`${PLAN}/${path}`, { headers: editor, data: { instruction: "x" } })).status()).toBe(403);
  }
  expect((await request.post(`${PLAN}/interpret`, { headers: admin, data: { instruction: " " } })).status()).toBe(400);

  await login(page, ADMIN);
  // The AI keeps Trainer One away on 10 March and cannot book flights.
  await page.route("**/api/globals/training-plan/interpret", async (route) => {
    const { instruction, settings } = route.request().postDataJSON() as { instruction: string; settings: Record<string, unknown> };
    expect(instruction).toBe("Trainer One is away on 10 March. Book their flights.");
    await route.fulfill({
      json: {
        understood: "Trainer One is unavailable on 10 March.",
        notApplied: ["Booking flights is not part of planning."],
        settings: { ...settings, ...SETTINGS, rules: { unavailable: [{ trainerId: trainerIds[0], from: "2030-03-10", to: "2030-03-10" }], blockedTypes: [], trainerPorts: [], excludeShips: [] } },
      },
    });
  });
  await page.goto("/admin/training-planner");
  await openSettings(page);
  await page.getByLabel("Instruction for the AI (optional)").fill("Trainer One is away on 10 March. Book their flights.");
  await page.getByRole("button", { name: "Ask AI for a plan" }).click();

  await expect(page.getByText("The AI applied: Trainer One is unavailable on 10 March.")).toBeVisible();
  await expect(page.getByText("Booking flights is not part of planning.")).toBeVisible();
  // The new plan closes Plan settings.
  await expect(page.getByRole("button", { name: "Plan settings" })).toHaveAttribute("aria-expanded", "false");
  await openSettings(page);
  await expect(page.getByRole("list", { name: "Rules" })).toContainText(`E2E Planner One ${RUN} unavailable on 10 Mar 2030`);
  // Beta needs a trainer on the 10th; only Trainer Two may take it.
  const beta = page.getByRole("region", { name: "Proposed sessions" }).getByRole("row", { name: new RegExp(SHIPS[1]) }).first();
  await expect(beta).toContainText(`E2E Planner Two ${RUN}`);

  // Removing the rule changes the settings for the next plan.
  await page.getByRole("button", { name: `Remove rule: E2E Planner One ${RUN} unavailable on 10 Mar 2030` }).click();
  await expect(page.getByRole("list", { name: "Rules" })).toHaveCount(0);

  // Clear empties the form and the instruction but keeps the current plan.
  await page.reload();
  await openSettings(page);
  await expect(page.getByLabel("Instruction for the AI (optional)")).toHaveValue("Trainer One is away on 10 March. Book their flights.");
  await page.getByRole("button", { name: "Clear settings" }).click();
  await expect(page.getByLabel("Instruction for the AI (optional)")).toHaveValue("");
  await expect(page.getByRole("list", { name: "Rules" })).toHaveCount(0);
  await expect(beta).toContainText(`E2E Planner Two ${RUN}`);
});

test("shows the stored AI summary", async ({ page, request }) => {
  const { current } = await ownPlan(request);
  await storePlan(request, { ...current, aiSummary: "One ship is planned in person." });
  await login(page, ADMIN);
  await page.goto("/admin/training-planner");
  await expect(page.getByText("AI summary: One ship is planned in person.")).toBeVisible();
});

test("applies an accepted move to the existing session", async ({ request }) => {
  const [session] = await sessionsOf(request);
  const current = (await ownPlan(request)).current!;
  const plan = current.plan as { proposals: { fields: Record<string, unknown> }[]; moves: unknown[] };
  // A move of Alpha's session to its 17 March sailing, with Trainer One.
  const to = { ...plan.proposals[0], fields: { cruise: sailingIds[2], trainer: trainerIds[0], type: "departureDay" } };
  const move = { session: { id: session.id }, to, reason: "Test" };
  await storePlan(request, { ...current, plan: { ...plan, moves: [move] }, moveStatus: {} });

  const accepted = await request.post(`${PLAN}/accept`, { headers: admin, data: { proposals: [], moves: [0] } });
  expect(await accepted.json()).toEqual({ failed: 0 });
  const [moved] = await sessionsOf(request);
  expect(moved.id).toBe(session.id);
  expect(moved.cruise).toBe(sailingIds[2]);
  expect(moved.startsAt.slice(0, 10)).toBe("2030-03-17");
});

test("clears the proposed sessions but keeps accepted ones", async ({ page, request }) => {
  // A fresh plan: the previous test stored a hand-made move the page cannot show.
  expect((await request.post(`${PLAN}/recommend`, { headers: admin, data: SETTINGS })).ok()).toBe(true);
  await login(page, ADMIN);
  await page.goto("/admin/training-planner");
  const sessions = page.getByRole("region", { name: "Proposed sessions" });
  await expect(sessions).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Clear proposed sessions" }).click();
  await expect(sessions).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Recommend with these settings" })).toBeVisible();
  expect((await ownPlan(request))?.current ?? null).toBeNull();
  expect(await sessionsOf(request)).toHaveLength(1);
});
