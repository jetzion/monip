import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import { expect, test, type APIRequestContext } from "@playwright/test";
import sharp from "sharp";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "approvals";
const PASSWORD = randomBytes(12).toString("hex");
const REPORTS = "/api/expense-reports";
const ROLES = ["admin", "editor", "trainer", "employee", "supervisor"] as const;
type Role = (typeof ROLES)[number];
type Report = {
  id: number;
  status: string;
  approvedTotal: number | null;
  reimbursableTotal: number;
  paidReference: string | null;
  lines: { id: string; approvedAmount: number | null }[];
  history: { action: string; byName: string; comment: string | null }[];
};

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

const headers = {} as Record<Role, Record<string, string>>;
const COMPLETE = {
  purpose: "E2E workflow",
  period: "month",
  month: "2027-01",
  lines: [
    { date: "2027-01-05", category: "taxi", merchant: "Cab", amount: 20 },
    { date: "2027-01-06", category: "software", merchant: "Vendor", amount: 50, paidWith: "companyCard" },
  ],
};

/** Its own shops: the same purchase on two reports is a warning to explain. */
let drafts = 0;
const ownLines = () => {
  drafts += 1;
  return COMPLETE.lines.map((line) => ({ ...line, merchant: `${line.merchant} ${drafts}` }));
};

const act = (request: APIRequestContext, role: Role, id: number, action: string, data: object = {}) =>
  request.post(`${REPORTS}/${id}/${action}`, { headers: headers[role], data });
const docOf = async (response: { json(): Promise<unknown> }) => ((await response.json()) as { doc: Report }).doc;
const draft = async (request: APIRequestContext, role: Role, data: object = {}) => {
  const response = await request.post(`${REPORTS}?depth=0`, { headers: headers[role], data: { ...COMPLETE, lines: ownLines(), ...data } });
  expect(response.status()).toBe(201);
  return docOf(response);
};
const submitted = async (request: APIRequestContext, role: Role, data: object = {}) => {
  const report = await draft(request, role, data);
  const response = await act(request, role, report.id, "submit");
  expect(response.status(), await response.text()).toBe(200);
  return docOf(response);
};
const canRead = async (request: APIRequestContext, role: Role, path: string) => (await request.get(path, { headers: headers[role] })).ok();

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  users("create", PASSWORD);
  for (const role of ROLES) {
    const response = await request.post("/api/users/login", { data: { email: `e2e-${USER_SET}-${role}@example.com`, password: PASSWORD } });
    headers[role] = { Authorization: `JWT ${((await response.json()) as { token: string }).token}` };
  }
});

// Deleting the accounts deletes their reports and receipts.
test.afterAll(() => {
  users("delete");
});

test("an incomplete report is not submitted, and says what is missing", async ({ request }) => {
  const report = await draft(request, "employee", { purpose: "", lines: [{ category: "lodging", amount: 90 }] });
  const response = await act(request, "employee", report.id, "submit");
  expect(response.status()).toBe(400);
  const message = await response.text();
  for (const part of ["Add the purpose.", "Expense 1", "merchant", "receipt"]) expect(message).toContain(part);
});

test("a submitted report is locked, and can be withdrawn by its claimant", async ({ request }) => {
  const { id } = await submitted(request, "employee");
  for (const role of ["employee", "admin", "supervisor"] as const) {
    expect((await request.patch(`${REPORTS}/${id}`, { headers: headers[role], data: { purpose: "Changed" } })).ok(), role).toBe(false);
    if (role !== "admin") expect((await request.delete(`${REPORTS}/${id}`, { headers: headers[role] })).ok(), role).toBe(false);
  }
  expect((await act(request, "admin", id, "withdraw")).status()).toBe(403);
  expect(await docOf(await act(request, "employee", id, "withdraw"))).toMatchObject({ status: "draft" });
  expect(await canRead(request, "supervisor", `${REPORTS}/${id}`)).toBe(false);
});

test("an edit saved while the report is submitted never changes a locked report", async ({ request }) => {
  for (let round = 0; round < 8; round++) {
    const { id } = await draft(request, "employee");
    const lines = [{ ...ownLines()[0], amount: 60 }];
    const [edit, submit] = await Promise.all([
      request.patch(`${REPORTS}/${id}`, { headers: headers.employee, data: { lines } }),
      act(request, "employee", id, "submit"),
    ]);
    expect(submit.ok()).toBe(true);
    const report = (await (await request.get(`${REPORTS}/${id}`, { headers: headers.employee })).json()) as Report;
    expect(report.status).toBe("submitted");
    // The submitted report is what was saved: the edit is either in it, or was refused.
    expect((await docOf(submit)).reimbursableTotal).toBe(report.reimbursableTotal);
    expect(report.reimbursableTotal).toBe(edit.ok() ? 60 : 20);
  }
});

test("two answers at the same moment: only the first counts", async ({ request }) => {
  const { id } = await submitted(request, "employee");
  const answers = await Promise.all([act(request, "supervisor", id, "approve"), act(request, "admin", id, "reject", { comment: "No" })]);
  expect(answers.map((answer) => answer.status()).sort()).toEqual([200, 400]);
});

test("only the right people approve", async ({ request }) => {
  const approvers: Record<"trainer" | "employee" | "supervisor", Role[]> = {
    trainer: ["admin", "supervisor"],
    employee: ["admin", "supervisor"],
    supervisor: ["admin"],
  };
  for (const [owner, allowed] of Object.entries(approvers) as [keyof typeof approvers, Role[]][]) {
    for (const role of ROLES) {
      const { id } = await submitted(request, owner);
      const response = await act(request, role, id, "approve");
      expect(response.ok(), `${role} approves ${owner}'s`).toBe(allowed.includes(role));
      expect((await request.post(`${REPORTS}/${id}/approve`)).status(), "visitor").toBe(403);
    }
  }
});

test("approving can reduce an amount, with a reason, and sets what is paid back", async ({ request }) => {
  const report = await submitted(request, "trainer");
  const [taxi] = report.lines;
  expect((await act(request, "supervisor", report.id, "approve", { amounts: { [taxi.id]: 15 } })).status()).toBe(400);
  expect((await act(request, "supervisor", report.id, "approve", { amounts: { [taxi.id]: 21 }, comment: "More" })).status()).toBe(400);
  const approved = await docOf(await act(request, "supervisor", report.id, "approve", { amounts: { [taxi.id]: 15 }, comment: "Limit" }));
  expect(approved).toMatchObject({ status: "approved", approvedTotal: 65, reimbursableTotal: 15 });
  expect(approved.lines.map((line) => line.approvedAmount)).toEqual([15, 50]);

  // Only an admin reopens it, with a reason; the approved amounts are cleared.
  expect((await act(request, "supervisor", report.id, "reopen", { comment: "Wrong" })).status()).toBe(403);
  expect((await act(request, "admin", report.id, "reopen")).status()).toBe(400);
  const reopened = await docOf(await act(request, "admin", report.id, "reopen", { comment: "Wrong" }));
  expect(reopened).toMatchObject({ status: "submitted", approvedTotal: null, reimbursableTotal: 20 });
});

test("a returned report is changed and submitted again, keeping its history", async ({ request }) => {
  const { id } = await submitted(request, "employee");
  expect((await act(request, "supervisor", id, "return")).status()).toBe(400);
  expect((await act(request, "supervisor", id, "return", { comment: "Which client?" })).ok()).toBe(true);

  const forged = { purpose: "E2E workflow, client A", history: [], status: "approved", approvedTotal: 999 };
  const changed = await docOf(await request.patch(`${REPORTS}/${id}`, { headers: headers.employee, data: forged }));
  expect(changed).toMatchObject({ status: "returned", approvedTotal: null });

  const again = await docOf(await act(request, "employee", id, "submit"));
  expect(again.history.map(({ action, byName, comment }) => [action, byName, comment])).toEqual([
    ["submit", "E2E employee", null],
    ["return", "E2E supervisor", "Which client?"],
    ["submit", "E2E employee", null],
  ]);
});

test("a rejected report is final; only an admin deletes it", async ({ request }) => {
  const { id } = await submitted(request, "employee");
  expect((await act(request, "supervisor", id, "reject")).status()).toBe(400);
  expect((await act(request, "supervisor", id, "reject", { comment: "Private cost" })).ok()).toBe(true);
  expect((await act(request, "employee", id, "submit")).status()).toBe(400);
  expect((await request.delete(`${REPORTS}/${id}`, { headers: headers.employee })).ok()).toBe(false);
  expect((await request.delete(`${REPORTS}/${id}`, { headers: headers.admin })).ok()).toBe(true);
});

test("only an admin marks a report as paid, and then nothing changes it; an admin can delete it", async ({ request }) => {
  const { id } = await submitted(request, "trainer");
  const payment = { paidOn: "2027-02-01", method: "Payroll", reference: "PR-12" };
  expect((await act(request, "admin", id, "pay", payment)).status()).toBe(400);
  await act(request, "supervisor", id, "approve");
  expect((await act(request, "supervisor", id, "pay", payment)).status()).toBe(403);
  expect((await act(request, "admin", id, "pay")).status()).toBe(400);
  expect(await docOf(await act(request, "admin", id, "pay", payment))).toMatchObject({ status: "paid", paidReference: "PR-12" });
  for (const action of ["reopen", "return", "reject", "pay"]) {
    expect((await act(request, "admin", id, action, { ...payment, comment: "Again" })).status(), action).toBe(400);
  }
  for (const role of ["trainer", "supervisor"] as const) {
    expect((await request.delete(`${REPORTS}/${id}`, { headers: headers[role] })).ok(), role).toBe(false);
  }
  expect((await request.delete(`${REPORTS}/${id}`, { headers: headers.admin })).ok()).toBe(true);
  expect(await canRead(request, "admin", `${REPORTS}/${id}`)).toBe(false);
});

test("an admin's report is approved on submit", async ({ request }) => {
  const report = await submitted(request, "admin");
  expect(report).toMatchObject({ status: "approved", approvedTotal: 70, reimbursableTotal: 20 });
  expect(report.history.map((event) => event.comment)).toEqual([null, "No approval needed (Admin)"]);
  expect(await docOf(await act(request, "admin", report.id, "reopen", { comment: "Fix" }))).toMatchObject({ status: "returned" });
});

test("receipts follow their report: supervisors see them once submitted, and nobody deletes them", async ({ request }) => {
  const buffer = await sharp({ create: { width: 200, height: 200, channels: 3, background: "#fff" } }).jpeg().toBuffer();
  const file = { name: "e2e-workflow.jpg", mimeType: "image/jpeg", buffer };
  const upload = await request.post("/api/receipts", {
    headers: headers.employee,
    multipart: { file, _payload: JSON.stringify({ reportStatus: "submitted" }) },
  });
  const receipt = ((await upload.json()) as { doc: { id: number; url: string; reportStatus: string } }).doc;
  expect(receipt.reportStatus).toBe("draft");
  const record = `/api/receipts/${receipt.id}`;

  const report = await draft(request, "employee", { lines: [{ ...ownLines()[0], receipts: [receipt.id] }] });
  expect(await canRead(request, "supervisor", receipt.url)).toBe(false);
  expect((await act(request, "employee", report.id, "submit")).ok()).toBe(true);
  expect(await canRead(request, "supervisor", receipt.url)).toBe(true);
  expect(await canRead(request, "trainer", receipt.url)).toBe(false);
  for (const role of ["employee", "admin"] as const) {
    expect((await request.delete(record, { headers: headers[role] })).ok(), role).toBe(false);
  }
  await act(request, "employee", report.id, "withdraw");
  expect(await canRead(request, "supervisor", receipt.url)).toBe(false);
  expect((await request.delete(record, { headers: headers.employee })).ok()).toBe(true);
});
