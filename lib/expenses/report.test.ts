import { describe, expect, it } from "vitest";

import { amountError, monthError, nextReportNumber, reportTotals, tripError, withUsdAmount } from "./report";

describe("expense report totals", () => {
  it("adds in cents and leaves company-card lines out of what is paid back", () => {
    const lines = [
      { usdAmount: 0.1, paidWith: "personalCard" },
      { usdAmount: 0.2, paidWith: "personalCash" },
      { usdAmount: 50, paidWith: "companyCard" },
      { usdAmount: null, paidWith: "personalCard" },
    ];
    expect(reportTotals(lines)).toEqual({ claimedTotal: 50.3, reimbursableTotal: 0.3 });
    expect(reportTotals([])).toEqual({ claimedTotal: 0, reimbursableTotal: 0 });
  });

  it("takes the USD amount from the amount for USD lines only", () => {
    expect(withUsdAmount({ currency: "USD", amount: 12.5, usdAmount: 99 }).usdAmount).toBe(12.5);
    expect(withUsdAmount({ amount: 12.5 }).usdAmount).toBe(12.5);
    expect(withUsdAmount({ currency: "EUR", amount: 10, usdAmount: 11.2 }).usdAmount).toBe(11.2);
  });
});

it("numbers reports by year", () => {
  expect(nextReportNumber(2027, null)).toBe("EXP-2027-0001");
  expect(nextReportNumber(2027, "EXP-2027-0041")).toBe("EXP-2027-0042");
});

it("checks formats and accepts empty values, so a draft can be incomplete", () => {
  for (const empty of [amountError(null), monthError(null), tripError(null, "2027-01-02")]) expect(empty).toBe(true);
  expect(amountError(19.99)).toBe(true);
  for (const bad of [0, -5, 1.234]) expect(amountError(bad)).not.toBe(true);
  expect(monthError("2027-01")).toBe(true);
  for (const bad of ["2027-13", "01/2027"]) expect(monthError(bad)).not.toBe(true);
  expect(tripError("2027-01-02", "2027-01-02")).toBe(true);
  expect(tripError("2027-01-03", "2027-01-02")).not.toBe(true);
});
