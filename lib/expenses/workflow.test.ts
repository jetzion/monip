import { describe, expect, it } from "vitest";

import type { ExpenseReport } from "../../payload-types";
import type { Policy } from "./policy";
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
  const POLICY = {
    receiptFrom: 75,
    mileageRates: [{ from: "2026-07-01", rate: 0.76 }],
    mealRates: [{ place: "Miami", from: "2026-10-01", daily: 92 }],
  } as Policy;
  const line = { id: "a", date: "2027-01-02", category: "taxi", merchant: "Cab", amount: 20, usdAmount: 20, currency: "USD", paidWith: "personalCard" };
  const report = (over: object) => ({ purpose: "Trip", period: "trip", tripFrom: "2027-01-01", tripTo: "2027-01-03", lines: [line], ...over }) as unknown as ExpenseReport;

  it("accepts a complete report", () => expect(submitProblems(report({}), POLICY)).toEqual([]));

  it("names what is missing", () => {
    expect(submitProblems(report({ purpose: " ", tripTo: null, lines: [] }), POLICY)).toHaveLength(3);
    expect(submitProblems(report({ period: "month" }), POLICY)).toEqual(["Add the month."]);
    expect(submitProblems(report({ lines: [line, { ...line, merchant: "", currency: "EUR", usdAmount: null }] }), POLICY)).toEqual([
      "Expense 2: add the merchant, amount in USD.",
    ]);
  });

  it("needs a receipt for lodging, airfare, and USD 75 or more, or a reason", () => {
    const missing = (over: object) => submitProblems(report({ lines: [{ ...line, ...over }] }), POLICY).length;
    expect(missing({ usdAmount: 74.99 })).toBe(0);
    expect(missing({ usdAmount: 75 })).toBe(1);
    expect(missing({ category: "lodging", nights: 1 })).toBe(1);
    expect(missing({ category: "airfare", receipts: [1] })).toBe(0);
    expect(missing({ usdAmount: 75, missingReceiptReason: "Lost" })).toBe(0);
    expect(missing({ category: "perDiem", place: "Miami", amount: 92, usdAmount: 92 })).toBe(0);
  });

  it("names the details each category needs", () => {
    const problems = (over: object) => submitProblems(report({ lines: [{ ...line, ...over }] }), POLICY);
    const drive = { category: "mileage", merchant: null, routeFrom: "Office", routeTo: "Port" };
    expect(problems({ category: "businessMeal" })).toEqual(["Cab: add the people present, business purpose."]);
    expect(problems({ category: "teamMeal", people: "Ana", description: "Planning" })).toEqual([]);
    expect(problems({ category: "travelMeal" })).toEqual(["Cab: add the place."]);
    expect(problems({ category: "lodging", missingReceiptReason: "Lost" })).toEqual(["Cab: add the number of nights."]);
    expect(problems({ category: "mileage", merchant: null })).toEqual(["Expense 1: add the start and end, miles, business purpose."]);
    expect(problems({ ...drive, miles: 50, amount: 38, usdAmount: 38, description: "Training" })).toEqual([]);
    expect(problems({ ...drive, miles: 50, amount: 36.25, usdAmount: 36.25, description: "Training" })).toEqual(["Office to Port: its rate has changed. Edit it and save it again."]);
    expect(problems({ category: "perDiem", place: "Oslo", amount: null, usdAmount: null })).toEqual([
      "Meal allowance, Oslo: add the rate for its place and date (an admin adds it under Expense policy).",
    ]);
  });

  it("allows one meal allowance a day, without travel meals beside it", () => {
    const allowance = { ...line, category: "perDiem", place: "Miami", amount: 92, usdAmount: 92 };
    const meal = { ...line, category: "travelMeal", place: "Miami" };
    expect(submitProblems(report({ lines: [allowance, allowance] }), POLICY)).toEqual(["2 Jan 2027 has more than one daily meal allowance: keep one."]);
    expect(submitProblems(report({ lines: [allowance, meal] }), POLICY)).toEqual(["2 Jan 2027 has a daily meal allowance and meals while traveling: keep one or the other."]);
    expect(submitProblems(report({ lines: [allowance, { ...meal, date: "2027-01-03" }] }), POLICY)).toEqual([]);
  });
});

it("approves the claimed amounts unless reduced, never more", () => {
  const lines = [{ id: "a", usdAmount: 20 }, { id: "b", usdAmount: 30 }] as never;
  expect(approveLines(lines, {})).toMatchObject({ isReduced: false, lines: [{ approvedAmount: 20 }, { approvedAmount: 30 }] });
  expect(approveLines(lines, { b: 10.5 })).toMatchObject({ isReduced: true, lines: [{ approvedAmount: 20 }, { approvedAmount: 10.5 }] });
  for (const bad of [{ b: 30.01 }, { b: -1 }, { b: "10" }, { c: 1 }, { b: 1.234 }]) expect(approveLines(lines, bad)).toHaveProperty("error");
});
