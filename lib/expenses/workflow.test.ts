import { describe, expect, it } from "vitest";

import type { ExpenseReport } from "../../payload-types";
import { approveLines, nextStatus, REPORT_ACTIONS, submitProblems, type ReportAction } from "./workflow";

const person = (role: string, id: number) => ({ id, role });
const [admin, supervisor, trainer, employee] = ["admin", "supervisor", "trainer", "employee"].map(person);
const result = (action: ReportAction, status: ExpenseReport["status"], claimant: ReturnType<typeof person> | null, user: ReturnType<typeof person>) => {
  const next = nextStatus(action, { status, claimant }, user);
  return "to" in next ? next.to : next.code;
};

describe("who may do what", () => {
  it("lets supervisors review trainers and employees, and admins everyone but admins", () => {
    for (const action of ["approve", "return", "reject"] as const) {
      for (const claimant of [trainer, employee]) {
        expect(result(action, "submitted", claimant, supervisor)).not.toBe(403);
        expect(result(action, "submitted", claimant, admin)).not.toBe(403);
      }
      expect(result(action, "submitted", supervisor, admin)).not.toBe(403);
      expect(result(action, "submitted", supervisor, person("supervisor", 9))).toBe(403);
      expect(result(action, "submitted", admin, person("admin", 9))).toBe(403);
      expect(result(action, "submitted", employee, trainer)).toBe(403);
    }
  });

  it("lets nobody review their own report", () => {
    for (const user of [admin, supervisor, trainer, employee]) expect(result("approve", "submitted", user, user)).toBe(403);
  });

  it("keeps payment and reopening to admins, and withdrawing to the claimant", () => {
    expect(result("pay", "approved", employee, supervisor)).toBe(403);
    expect(result("reopen", "approved", employee, supervisor)).toBe(403);
    expect(result("pay", "approved", employee, admin)).toBe("paid");
    expect(result("reopen", "approved", employee, admin)).toBe("submitted");
    expect(result("withdraw", "submitted", employee, employee)).toBe("draft");
    expect(result("withdraw", "submitted", employee, admin)).toBe(403);
  });

  it("lets only admins handle a report whose claimant's account is gone", () => {
    expect(result("approve", "submitted", null, admin)).toBe("approved");
    expect(result("approve", "submitted", null, supervisor)).toBe(403);
  });
});

it("approves admins' reports on submit, and returns a reopened one to them", () => {
  expect(result("submit", "draft", admin, admin)).toBe("approved");
  expect(result("reopen", "approved", admin, admin)).toBe("returned");
  expect(result("submit", "returned", employee, employee)).toBe("submitted");
});

it("never leaves paid or rejected", () => {
  for (const status of ["paid", "rejected"] as const) {
    for (const action of REPORT_ACTIONS) for (const user of [admin, employee]) expect(typeof result(action, status, employee, user)).toBe("number");
  }
});

describe("submitting", () => {
  const line = { id: "a", date: "2027-01-02", category: "taxi", merchant: "Cab", amount: 20, usdAmount: 20, currency: "USD", paidWith: "personalCard" };
  const report = (over: object) => ({ purpose: "Trip", period: "trip", tripFrom: "2027-01-01", tripTo: "2027-01-03", lines: [line], ...over }) as unknown as ExpenseReport;

  it("accepts a complete report", () => expect(submitProblems(report({}), 75)).toEqual([]));

  it("names what is missing", () => {
    expect(submitProblems(report({ purpose: " ", tripTo: null, lines: [] }), 75)).toHaveLength(3);
    expect(submitProblems(report({ period: "month" }), 75)).toEqual(["Add the month."]);
    expect(submitProblems(report({ lines: [line, { ...line, merchant: "", currency: "EUR", usdAmount: null }] }), 75)).toEqual([
      "Expense 2: add the merchant, amount in USD.",
    ]);
  });

  it("needs a receipt for lodging, airfare, and USD 75 or more, or a reason", () => {
    const missing = (over: object) => submitProblems(report({ lines: [{ ...line, ...over }] }), 75).length;
    expect(missing({ usdAmount: 74.99 })).toBe(0);
    expect(missing({ usdAmount: 75 })).toBe(1);
    expect(missing({ category: "lodging" })).toBe(1);
    expect(missing({ category: "airfare", receipts: [1] })).toBe(0);
    expect(missing({ usdAmount: 75, missingReceiptReason: "Lost" })).toBe(0);
    expect(missing({ usdAmount: 200, category: "perDiem" })).toBe(0);
  });
});

it("approves the claimed amounts unless reduced, never more", () => {
  const lines = [{ id: "a", usdAmount: 20 }, { id: "b", usdAmount: 30 }] as never;
  expect(approveLines(lines, {})).toMatchObject({ isReduced: false, lines: [{ approvedAmount: 20 }, { approvedAmount: 30 }] });
  expect(approveLines(lines, { b: 10.5 })).toMatchObject({ isReduced: true, lines: [{ approvedAmount: 20 }, { approvedAmount: 10.5 }] });
  for (const bad of [{ b: 30.01 }, { b: -1 }, { b: "10" }, { c: 1 }, { b: 1.234 }]) expect(approveLines(lines, bad)).toHaveProperty("error");
});
