import type { GlobalConfig, NumberField } from "payload";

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
      name: "overEstimate",
      label: "Percent over the estimate",
      type: "number",
      required: true,
      min: 0,
      max: 1000,
      defaultValue: 20,
      admin: {
        step: 1,
        width: "33%",
        description: "A trip's flight, hotel, car rental, or taxi and rideshare costs above the training session's estimate by more than this give a warning.",
      },
    },
  ],
};
