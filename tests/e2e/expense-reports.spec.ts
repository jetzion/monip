import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import { expect, test, type APIRequestContext } from "@playwright/test";
import sharp from "sharp";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "expenses";
const PASSWORD = randomBytes(12).toString("hex");
const RUN = randomBytes(3).toString("hex");
const REPORTS = "/api/expense-reports";
const ROLES = ["admin", "editor", "trainer", "employee", "supervisor"] as const;
type Role = (typeof ROLES)[number];
type Line = { id: string; usdAmount: number | null; receipts: number[] };
type Report = {
  id: number;
  number: string;
  status: string;
  claimant: number;
  claimantName: string;
  purpose: string;
  claimedTotal: number;
  reimbursableTotal: number;
  sessions: number[];
  lines: Line[];
};

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

const headers = {} as Record<Role, Record<string, string>>;
const ids = {} as Record<Role, number>;
const trainerIds: number[] = [];
const sessionIds: number[] = [];
let photo: Buffer;

const create = (request: APIRequestContext, role: Role, data: object = {}) =>
  request.post(`${REPORTS}?depth=0`, { headers: headers[role], data: { purpose: `E2E ${RUN}`, ...data } });
const update = (request: APIRequestContext, role: Role, id: number, data: object) =>
  request.patch(`${REPORTS}/${id}?depth=0`, { headers: headers[role], data });
const docOf = async (response: { json(): Promise<unknown> }) => ((await response.json()) as { doc: Report }).doc;
const uploadReceipt = async (request: APIRequestContext, role: Role) => {
  const file = { name: `e2e-exp-${RUN}.jpg`, mimeType: "image/jpeg", buffer: photo };
  const response = await request.post("/api/receipts", { headers: headers[role], multipart: { file, _payload: "{}" } });
  return ((await response.json()) as { doc: { id: number; url: string } }).doc;
};

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  users("create", PASSWORD);
  for (const role of ROLES) {
    const response = await request.post("/api/users/login", { data: { email: `e2e-${USER_SET}-${role}@example.com`, password: PASSWORD } });
    const { token, user } = (await response.json()) as { token: string; user: { id: number } };
    headers[role] = { Authorization: `JWT ${token}` };
    ids[role] = user.id;
  }
  photo = await sharp({ create: { width: 200, height: 200, channels: 3, background: "#fff" } }).jpeg().toBuffer();

  // Two trainers with one session each; the trainer account is the first one's.
  const sailing = ((await (await request.get("/api/cruise-sailings?limit=1&depth=0", { headers: headers.admin })).json()) as { docs: { id: number }[] }).docs[0];
  for (const name of ["Own", "Other"]) {
    const trainer = await request.post("/api/trainers", { headers: headers.admin, data: { firstName: "E2E", lastName: `Expenses ${name} ${RUN}` } });
    trainerIds.push(((await trainer.json()) as { doc: { id: number } }).doc.id);
    const session = await request.post("/api/training-sessions", {
      headers: headers.admin,
      data: { cruise: sailing.id, trainer: trainerIds.at(-1), type: "online", date: "2031-02-03", startTime: "09:00", timeZone: "America/New_York", durationHours: "2" },
    });
    expect(session.status()).toBe(201);
    sessionIds.push(((await session.json()) as { doc: { id: number } }).doc.id);
  }
  expect((await request.patch(`/api/users/${ids.trainer}`, { headers: headers.admin, data: { trainer: trainerIds[0] } })).ok()).toBe(true);
});

test.afterAll(async ({ request }) => {
  await request.delete(`${REPORTS}?where[purpose][like]=E2E ${RUN}`, { headers: headers.admin });
  await request.delete(`/api/receipts?where[filename][like]=e2e-exp-${RUN}`, { headers: headers.admin });
  for (const id of sessionIds) await request.delete(`/api/training-sessions/${id}`, { headers: headers.admin });
  await request.patch(`/api/users/${ids.trainer}`, { headers: headers.admin, data: { trainer: null } });
  for (const id of trainerIds) await request.delete(`/api/trainers/${id}`, { headers: headers.admin });
  users("delete");
});

test("everyone but editors and visitors starts a report, which is theirs and numbered", async ({ request }) => {
  const numbers: string[] = [];
  for (const role of ["admin", "trainer", "employee", "supervisor"] as const) {
    const response = await create(request, role);
    expect(response.status(), role).toBe(201);
    const report = await docOf(response);
    expect(report, role).toMatchObject({ status: "draft", claimant: ids[role], claimantName: `E2E ${role}`, claimedTotal: 0 });
    expect(report.number).toMatch(/^EXP-\d{4}-\d{4}$/);
    numbers.push(report.number);
  }
  expect(new Set(numbers).size).toBe(4);
  expect((await create(request, "editor")).status()).toBe(403);
  expect((await request.post(REPORTS, { data: {} })).status()).toBe(403);
});

test("reports started at the same moment each get their own number", async ({ request }) => {
  const responses = await Promise.all(Array.from({ length: 6 }, () => create(request, "employee")));
  expect(responses.map((response) => response.status())).toEqual(Array(6).fill(201));
  const numbers = await Promise.all(responses.map(async (response) => (await docOf(response)).number));
  expect(new Set(numbers).size).toBe(6);
});

test("claimants cannot set the claimant, status, number, or totals", async ({ request }) => {
  const forged = { claimant: ids.admin, status: "approved", number: "EXP-1999-0001", claimedTotal: 999, reimbursableTotal: 999, claimantName: "Someone" };
  const expected = { claimant: ids.employee, status: "draft", claimedTotal: 0, reimbursableTotal: 0, claimantName: "E2E employee" };
  const report = await docOf(await create(request, "employee", forged));
  expect(report).toMatchObject(expected);
  expect(report.number).not.toBe(forged.number);
  expect(await docOf(await update(request, "employee", report.id, forged))).toMatchObject({ ...expected, number: report.number });
});

test("admins start a report for someone else, but not for an editor", async ({ request }) => {
  const receipt = await uploadReceipt(request, "admin");
  const report = await docOf(await create(request, "admin", { claimant: ids.employee, lines: [{ receipts: [receipt.id] }] }));
  expect(report).toMatchObject({ claimant: ids.employee, claimantName: "E2E employee" });
  // The receipt becomes the employee's, so they can open it.
  expect((await request.get(receipt.url, { headers: headers.employee })).status()).toBe(200);
  expect((await create(request, "admin", { claimant: ids.editor })).status()).toBe(400);
});

test("a draft can be incomplete; totals are in USD and leave out the company card", async ({ request }) => {
  const report = await docOf(
    await create(request, "employee", {
      lines: [
        {},
        { category: "taxi", merchant: "Cab", amount: 20.1, usdAmount: 500 },
        { category: "lodging", merchant: "Hotel", amount: 100, currency: "EUR", usdAmount: 112.35 },
        { category: "airfare", merchant: "Airline", amount: 300, paidWith: "companyCard" },
      ],
    }),
  );
  expect(report.lines.map((line) => line.usdAmount)).toEqual([null, 20.1, 112.35, 300]);
  expect(report).toMatchObject({ claimedTotal: 432.45, reimbursableTotal: 132.45 });

  // Changing only the purpose keeps the lines and totals.
  expect(await docOf(await update(request, "employee", report.id, { purpose: `E2E ${RUN} new` }))).toMatchObject({ claimedTotal: 432.45, lines: report.lines });

  for (const bad of [{ lines: [{ amount: -1 }] }, { month: "2027-13" }, { tripFrom: "2027-01-05", tripTo: "2027-01-04" }]) {
    expect((await update(request, "employee", report.id, bad)).status(), JSON.stringify(bad)).toBe(400);
  }
});

test("drafts are read and changed only by their claimant and admins", async ({ request }) => {
  const readers: Record<Exclude<Role, "editor">, Role[]> = {
    admin: ["admin"],
    supervisor: ["admin", "supervisor"],
    trainer: ["admin", "trainer"],
    employee: ["admin", "employee"],
  };
  for (const [owner, allowed] of Object.entries(readers) as [Exclude<Role, "editor">, Role[]][]) {
    const { id } = await docOf(await create(request, owner));
    for (const role of ROLES) {
      expect((await request.get(`${REPORTS}/${id}`, { headers: headers[role] })).ok(), `${role} reads ${owner}'s`).toBe(allowed.includes(role));
      const changes = role === "admin" || role === owner;
      expect((await update(request, role, id, { notes: role })).ok(), `${role} changes ${owner}'s`).toBe(changes);
      if (!changes) expect((await request.delete(`${REPORTS}/${id}`, { headers: headers[role] })).ok(), `${role} deletes ${owner}'s`).toBe(false);
    }
    expect((await request.get(`${REPORTS}/${id}`)).ok(), `visitor reads ${owner}'s`).toBe(false);
    expect((await request.delete(`${REPORTS}/${id}`, { headers: headers[owner] })).ok(), `${owner} deletes their own`).toBe(true);
  }
});

test("only the claimant's own receipts, each on one report, and deleted with it", async ({ request }) => {
  const own = await uploadReceipt(request, "employee");
  const someoneElses = await uploadReceipt(request, "trainer");
  expect((await create(request, "employee", { lines: [{ receipts: [someoneElses.id] }] })).status()).toBe(403);
  // Nor can an admin move a trainer's receipt to an employee.
  expect((await create(request, "admin", { claimant: ids.employee, lines: [{ receipts: [someoneElses.id] }] })).status()).toBe(403);

  const report = await docOf(await create(request, "employee", { lines: [{ receipts: [own.id] }] }));
  expect(report.lines[0].receipts).toEqual([own.id]);
  expect((await create(request, "employee", { lines: [{ receipts: [own.id] }] })).status()).toBe(400);

  expect((await request.delete(`${REPORTS}/${report.id}`, { headers: headers.employee })).ok()).toBe(true);
  expect((await request.get(own.url, { headers: headers.admin })).ok()).toBe(false);
});

test("trainers add only their own sessions; people without a Trainer record none", async ({ request }) => {
  const report = await docOf(await create(request, "trainer", { sessions: [sessionIds[0]] }));
  expect(report.sessions).toEqual([sessionIds[0]]);
  expect((await update(request, "trainer", report.id, { sessions: sessionIds })).status()).toBe(403);
  expect((await create(request, "employee", { sessions: [sessionIds[0]] })).status()).toBe(403);
});
