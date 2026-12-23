import type { CheckboxField, DateField, GlobalConfig, NumberField } from "payload";

import { editTabsForAdminsAndEditors, isAdmin, isAdminOrSupervisor } from "../access/roles";

const days = (name: string, label: string, defaultValue: number, description: string): NumberField => ({
  name,
  label,
  type: "number",
  required: true,
  min: 0,
  max: 365,
  defaultValue,
  admin: { step: 1, width: "33%", description },
});

const percent = (name: string, label: string, defaultValue: number, description: string): NumberField => ({
  name,
  label,
  type: "number",
  required: true,
  min: 0,
  max: 1000,
  defaultValue,
  admin: { step: 1, width: "50%", description },
});

const emails = (name: string, label: string, description: string, defaultValue = true): CheckboxField => ({
  name,
  label,
  type: "checkbox",
  defaultValue,
  admin: { description },
});

const from: DateField = {
  name: "from",
  label: "From",
  type: "date",
  required: true,
  admin: { width: "33%", date: { pickerAppearance: "dayOnly", displayFormat: "d MMM yyyy" } },
};

const rate = (name: string, label: string, step: number): NumberField => ({
  name,
  label,
  type: "number",
  required: true,
  min: 0,
  admin: { step, width: "33%", components: { beforeInput: ["/components/admin/DollarPrefix#DollarPrefix"] } },
});

/** IRS standard mileage rates for business (irs.gov, read 2026-12-23). */
const MILEAGE_RATES = [
  { from: "2026-01-01T12:00:00.000Z", rate: 0.725 },
  { from: "2026-07-01T12:00:00.000Z", rate: 0.76 },
];

/** GSA meals and incidental expenses, fiscal year 2027 (gsa.gov, read 2026-12-23). */
const MEAL_RATES = [
  ["Miami, Florida", 92],
  ["Fort Lauderdale, Florida", 86],
  ["Port Canaveral, Florida", 74],
  ["Tampa, Florida", 80],
  ["Galveston, Texas", 74],
  ["Seattle, Washington", 92],
  ["Los Angeles, California", 86],
  ["Elsewhere in the US (standard rate)", 68],
].map(([place, daily]) => ({ place, from: "2026-10-01T12:00:00.000Z", daily }));

/**
 * The limits expense reports are checked against (lib/expenses/policy.ts).
 * Admins change them, Supervisors view them; claimants see only the results.
 */
export const ExpensePolicy: GlobalConfig = {
  slug: "expense-policy",
  label: "Expense policy",
  admin: {
    group: "Expenses",
    components: {
      views: { edit: editTabsForAdminsAndEditors },
    },
    description: "The limits expense reports are checked against. A warning does not stop a report: the claimant explains it, and the reviewer sees both.",
  },
  access: { read: isAdminOrSupervisor, update: isAdmin },
  fields: [
    {
      type: "row",
      fields: [
        {
          name: "receiptFrom",
          label: "Receipt needed from",
          type: "number",
          required: true,
          min: 0,
          defaultValue: 75,
          admin: {
            step: 1,
            width: "33%",
            description: "In US dollars. Lodging and airfare always need a receipt, or the reason there is none.",
            components: { beforeInput: ["/components/admin/DollarPrefix#DollarPrefix"] },
          },
        },
        days("tripMargin", "Days around the trip", 2, "Expenses this many days before or after the trip give no warning."),
        days("submitWithin", "Days to submit", 30, "Counted from the end of the trip, or from the expense's date on a monthly report."),
      ],
    },
    {
      type: "row",
      fields: [
        percent("overEstimate", "Percent over the estimate", 20, "A trip's flight, hotel, car rental, or taxi and rideshare costs above the training session's estimate by more than this give a warning."),
        percent("overHotelRate", "Percent over the hotel rate", 25, "A hotel's price per night above the port's usual rate (Port time zones, or the default in Training planning costs) by more than this gives a warning."),
      ],
    },
    {
      name: "mileageRates",
      label: "Mileage rates",
      labels: { singular: "Mileage rate", plural: "Mileage rates" },
      type: "array",
      defaultValue: MILEAGE_RATES,
      admin: {
        description: "The IRS standard mileage rate for business, in US dollars per mile (irs.gov/tax-professionals/standard-mileage-rates). When it changes, add a row with its first day; keep the old rows for earlier expenses.",
      },
      fields: [{ type: "row", fields: [from, rate("rate", "Per mile", 0.005)] }],
    },
    {
      name: "mealRates",
      label: "Daily meal rates",
      labels: { singular: "Meal rate", plural: "Meal rates" },
      type: "array",
      defaultValue: MEAL_RATES,
      admin: {
        description: "The US federal rate for meals and incidental expenses, in US dollars per full day (gsa.gov/perdiem; State Department rates abroad). The first and last day of travel count 75%. GSA rates change each October: add a row with the same place and the new first day; keep the old rows.",
      },
      fields: [{ type: "row", fields: [{ name: "place", type: "text", required: true, maxLength: 200, admin: { width: "34%" } }, from, rate("daily", "Per day", 1)] }],
    },
    {
      type: "collapsible",
      label: "Emails",
      admin: { description: "Sent to the address each person signs in with. They name the report and its total, never its expenses or receipts." },
      fields: [
        emails("emailApprovers", "Reports to review", "To every supervisor and admin, when a trainer or employee submits a report."),
        emails("emailSupervisorReports", "Supervisors' reports to review", "To every admin, when a supervisor submits a report.", false),
        emails("emailClaimants", "Decisions and payments", "To the person whose report was returned, approved, rejected, or paid."),
        emails("emailTrainers", "Reminder after a trip", "To a trainer whose trip has no report, 5 days before the end of Days to submit (25 days after the trip when that is 30)."),
      ],
    },
  ],
};
