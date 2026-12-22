import type { CollectionConfig } from "payload";

import { editTabsForAdminsAndEditors, isAdmin, isAdminField, isAdminOrTrainer, isTraining } from "../access/roles";
import { importEndpoint } from "../lib/sailings/import-endpoint";
import { templateEndpoint } from "../lib/sailings/template-endpoint";
import { isTimesOnly, timesOnlyWhere } from "../lib/sailings/times-only";
import { isTime } from "../lib/training/time";

const fullTextCell = "/components/admin/FullTextCell#FullTextCell";

const dayOnly = { date: { pickerAppearance: "dayOnly" as const, displayFormat: "d MMM yyyy" } };

/** Only admins change this field; trainers may change only Arrival and Departure. */
const adminOnly = { update: isAdminField };

const validTime = (value: string | null | undefined) => !value || isTime(value) || "Enter a time as HH:MM, for example 07:30.";

/**
 * Cruise sailings imported from the fleet calendar workbook (Sailings sheet).
 * Admins edit; trainers view and change only Arrival and Departure. Operator data
 * is commercially sensitive and never public.
 * Ship + Start date identifies a sailing; re-imports match on it.
 */
export const CruiseSailings: CollectionConfig = {
  slug: "cruise-sailings",
  labels: { singular: "Sailing", plural: "Cruise Fleet Schedule" },
  admin: {
    group: "Training",
    useAsTitle: "ship",
    defaultColumns: [
      "cruiseLine",
      "ship",
      "operator",
      "startDate",
      "endDate",
      "nights",
      "startPort",
      "endPort",
      // portsInOrder and source start hidden; "Hide Ports in order and Source" shows them.
      "confidence",
      "arrival",
      "departure",
    ],
    description:
      "Cruise sailings imported from the fleet calendar workbook. Admins and trainers only; only admins import or edit, and trainers may change Arrival and Departure.",
    pagination: { defaultLimit: 10, limits: [10, 25, 50, 100] },
    // "Hide sailings without arrival and departure times" (on by default).
    baseFilter: async ({ req }) => ((await isTimesOnly(req.payload, req.user)) ? timesOnlyWhere : null),
    components: {
      views: { edit: editTabsForAdminsAndEditors },
      beforeList: ["/components/admin/TrainingNav#TrainingNavBeforeList"],
      beforeListTable: [
        "/components/admin/SailingActions#SailingActions",
        "/components/admin/SailingFilters#SailingFilters",
      ],
    },
  },
  defaultSort: ["startDate", "cruiseLine", "ship"],
  endpoints: [templateEndpoint, importEndpoint],
  access: {
    read: isTraining,
    create: isAdmin,
    // Trainers change Arrival and Departure only (other fields are admin-only); Supervisors view.
    update: isAdminOrTrainer,
    delete: isAdmin,
  },
  indexes: [{ fields: ["ship", "startDate"], unique: true }],
  fields: [
    {
      type: "row",
      fields: [
        { name: "cruiseLine", label: "Cruise line", type: "text", access: adminOnly, required: true, index: true },
        { name: "ship", label: "Ship", type: "text", access: adminOnly, required: true, index: true },
        { name: "operator", label: "Operator", type: "text", access: adminOnly, index: true },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "startDate", label: "Start date", type: "date", access: adminOnly, required: true, index: true, admin: dayOnly },
        { name: "endDate", label: "End date", type: "date", access: adminOnly, index: true, admin: dayOnly },
        { name: "nights", label: "Nights", type: "number", access: adminOnly, min: 0, admin: { step: 1 } },
      ],
    },
    {
      type: "row",
      fields: [
        { name: "startPort", label: "Start port", type: "text", access: adminOnly, index: true },
        { name: "endPort", label: "End port", type: "text", access: adminOnly },
      ],
    },
    {
      name: "portsInOrder",
      access: adminOnly,
      label: "Ports in order",
      type: "textarea",
      admin: {
        description: 'Itinerary as in the workbook, for example "Miami, Florida → At sea → …".',
        components: { Cell: fullTextCell },
      },
    },
    {
      type: "row",
      fields: [
        {
          name: "confidence",
          access: adminOnly,
          label: "Confidence",
          type: "text",
          admin: { components: { Cell: "/components/admin/ConfidenceCell#ConfidenceCell" } },
        },
        {
          name: "source",
          access: adminOnly,
          label: "Source",
          type: "textarea",
          admin: { description: "Usually a URL.", components: { Cell: fullTextCell } },
        },
      ],
    },
    {
      type: "row",
      fields: [
        {
          name: "arrival",
          label: "Arrival",
          type: "text",
          validate: validTime,
          admin: { description: "Ship's arrival time at the start port on embarkation day (HH:MM)." },
        },
        {
          name: "departure",
          label: "Departure",
          type: "text",
          validate: validTime,
          admin: { description: "Ship's departure time from the start port on embarkation day (HH:MM)." },
        },
      ],
    },
  ],
};
