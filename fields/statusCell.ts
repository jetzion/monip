import type { Field } from "payload";

/**
 * Shows Payload's own `_status` field as a pill in lists. Payload merges this into
 * the `_status` field it adds for drafts; the empty options list keeps its options
 * (arrays are combined), so the database schema is unchanged.
 */
export const statusCell: Field = {
  name: "_status",
  type: "select",
  label: "Status",
  options: [],
  admin: { components: { Cell: "/components/admin/StatusCell#StatusCell" } },
};
