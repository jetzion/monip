import type { Payload } from "payload";
import { afterEach, expect, it, vi } from "vitest";

import type { ExpenseReport } from "../../payload-types";
import { notifyStep } from "./notify";
import type { ReportAction } from "./workflow";

const ON = { emailApprovers: true, emailSupervisorReports: true, emailClaimants: true, emailTrainers: true };
const report = (over: object = {}) =>
  ({
    id: 9,
    number: "EXP-2027-0001",
    claimant: 1,
    claimantName: "Sam",
    status: "submitted",
    claimedTotal: 120,
    approvedTotal: 100,
    reimbursableTotal: 80,
    lines: [{ merchant: "Secret Bistro" }],
    history: [{ action: "submit", comment: "Late" }, { action: "return", comment: "Add the hotel bill" }],
    ...over,
  }) as unknown as ExpenseReport;

/** What is sent when this person acts on a report of someone with this role. */
async function sent(action: ReportAction, { role = "trainer", active = true, actor = 5, settings = {}, over = {}, fails = false } = {}) {
  const emails: { to: string[]; subject: string; text: string }[] = [];
  const find = vi.fn(async () => ({ docs: [{ email: "boss@example.com" }] }));
  const sendEmail = vi.fn(async (email: { to: string[]; subject: string; text: string }) => {
    emails.push(email);
    if (fails) throw new Error("down");
  });
  const logger = { warn: vi.fn(), error: vi.fn() };
  const payload = {
    findGlobal: async () => ({ ...ON, ...settings }),
    findByID: async () => ({ id: 1, role, active, email: "sam@example.com" }),
    find,
    sendEmail,
    logger,
  } as unknown as Payload;
  await notifyStep(payload, action, report(over), actor);
  return { emails, where: JSON.stringify(find.mock.calls), logger };
}

afterEach(() => vi.unstubAllEnvs());

it("emails those who can approve a submitted report, except whoever submitted it", async () => {
  const { emails, where } = await sent("submit");
  expect(emails).toHaveLength(1);
  expect(emails[0]).toMatchObject({ to: ["boss@example.com"], subject: "Expense report EXP-2027-0001 to review" });
  expect(emails[0].text).toContain("Sam submitted expense report EXP-2027-0001 for $120.00.");
  expect(emails[0].text).toContain("/admin/collections/expense-reports/9");
  expect(where).toContain('"in":["admin","supervisor"]');
  expect(where).toContain('"not_equals":5');
  expect((await sent("submit", { role: "supervisor" })).where).toContain('"in":["admin"]');
});

it("emails nobody about a report approved on submit", async () => {
  expect((await sent("submit", { role: "admin", over: { status: "approved" } })).emails).toEqual([]);
});

it("tells the claimant about decisions and payment, with the comment but no expenses", async () => {
  const [returned] = (await sent("return")).emails;
  expect(returned).toMatchObject({ to: ["sam@example.com"], subject: "Changes needed: expense report EXP-2027-0001" });
  expect(returned.text).toContain("Comment: Add the hotel bill");
  expect((await sent("approve")).emails[0].text).toContain("approved for $100.00");
  expect((await sent("reject")).emails[0].subject).toMatch(/^Rejected/);
  const [paid] = (await sent("pay", { over: { paidOn: "2027-02-01T12:00:00.000Z", paidMethod: "Payroll", paidReference: "R-1", history: [{ action: "pay" }] } })).emails;
  expect(paid.text).toContain("$80.00.\nPayment: 1 Feb 2027, Payroll, R-1");
  for (const action of ["submit", "return", "approve", "reject", "pay"] as const) expect((await sent(action)).emails[0].text, action).not.toContain("Bistro");
});

it("sends nothing for other steps, one's own steps, closed accounts, or emails turned off", async () => {
  for (const action of ["withdraw", "reopen"] as const) expect((await sent(action)).emails, action).toEqual([]);
  expect((await sent("pay", { actor: 1 })).emails).toEqual([]);
  expect((await sent("pay", { active: false })).emails).toEqual([]);
  expect((await sent("pay", { settings: { emailClaimants: false } })).emails).toEqual([]);
  expect((await sent("submit", { settings: { emailApprovers: false } })).emails).toEqual([]);
  expect((await sent("submit", { role: "supervisor", settings: { emailSupervisorReports: false } })).emails).toEqual([]);
});

it("never fails the step, and logs no address", async () => {
  const { logger } = await sent("approve", { fails: true });
  expect(logger.error).toHaveBeenCalledOnce();
  expect(JSON.stringify(logger.error.mock.calls)).not.toContain("example.com");
});

it("does not claim to send in production without a mail service", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SITE_URL", "https://example.com");
  vi.stubEnv("RESEND_API_KEY", "");
  const { emails, logger } = await sent("approve");
  expect(emails).toEqual([]);
  expect(logger.warn).toHaveBeenCalledOnce();
});
