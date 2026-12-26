import type { Access, CollectionConfig, Condition, FieldAccess } from "payload";

import { isAdmin, isAdminField, usesConcepts } from "../access/roles";
import { conceptActionEndpoints } from "../lib/concepts/action-endpoint";
import { discussEndpoint } from "../lib/concepts/discuss-endpoint";
import { draftEndpoint } from "../lib/concepts/draft-endpoint";
import { answerEditor } from "../fields/conceptAnswer";
import { MAX_FILE_MB, MAX_FILES } from "../lib/concepts/files";
import { deleteFiles, deleteParts, prepareConcept } from "../lib/concepts/hooks";
import { CONCEPT_ACTIONS, CONCEPT_STATUSES, type ConceptStatus, DETAIL_STATUSES, OUTCOMES, PROGRESS_STATUSES, STANDINGS } from "../lib/concepts/options";
import { pictureEndpoint } from "../lib/concepts/picture-endpoint";
import { ASKED_OF, byKind, DECISION_KINDS } from "../lib/concepts/record";
import { MAX_NOTE, MAX_SECTION, MAX_SECTIONS } from "../lib/concepts/spec";
import { specEndpoint } from "../lib/concepts/spec-endpoint";

const never: FieldAccess = () => false;
/** Set by the server (lib/concepts), never by the person saving. */
const setByServer = { access: { create: never, update: never }, admin: { hidden: true } };
/** Shown in the status bar instead of as a field, but still a list column. (A `condition` would make the field optional.) */
const inPanel = "/components/admin/ConceptStatus#ShownInPanel";
const dayOnly = { pickerAppearance: "dayOnly" as const, displayFormat: "d MMM yyyy" };

const inStatus = (statuses: ConceptStatus[]): FieldAccess => ({ doc }) => statuses.includes(doc?.status);
const details = { update: inStatus(DETAIL_STATUSES) };
const progress = { create: never, update: inStatus(PROGRESS_STATUSES) };

/** Admins and supervisors change any concept, others their own, while its status allows changes. */
const canEdit: Access = ({ req }) => {
  if (!usesConcepts(req) || !req.user) return false;
  const open = { status: { in: [...DETAIL_STATUSES, ...PROGRESS_STATUSES] } };
  return req.user.role === "admin" || req.user.role === "supervisor" ? open : { and: [open, { submitter: { equals: req.user.id } }] };
};

/** Once the review has started. */
const isReviewed = (data: Partial<{ status: string }>) => Boolean(data?.status) && data.status !== "draft";
const hasSpec = (data: Partial<{ spec: { sections?: unknown[] | null } | null }>) => Boolean(data?.spec?.sections?.length);
const isAfterApproval = (data: Partial<{ sentOn: string | null }>) => Boolean(data?.sentOn);
/** Admins keep quotes there before anything is sent. */
const hasFactoryTab: Condition = (data, _, { user }) => isAfterApproval(data) || (Boolean(data?.id) && user?.role === "admin");

/**
 * Product ideas on their way to a factory (monip-group-product-manager-prompt.md). Confidential:
 * for admins, supervisors, trainers, and employees. The status changes only through
 * lib/concepts/action-endpoint.ts.
 */
export const ProductConcepts: CollectionConfig = {
  slug: "product-concepts",
  labels: { singular: "Product concept", plural: "Product concepts" },
  admin: {
    group: "Product Concepts",
    hidden: ({ user }) => (user as { role?: string } | null)?.role === "editor",
    useAsTitle: "name",
    defaultColumns: ["name", "status", "revision", "submitterName", "updatedAt"],
    description: "Product ideas, from the first submission to factory review.",
    components: { beforeListTable: ["/components/admin/EmptyListHint#EmptyListHint"] },
  },
  defaultSort: "-updatedAt",
  disableDuplicate: true,
  access: { read: ({ req }) => usesConcepts(req), create: ({ req }) => usesConcepts(req), update: canEdit, delete: isAdmin },
  endpoints: [...conceptActionEndpoints, discussEndpoint, draftEndpoint, specEndpoint, pictureEndpoint],
  hooks: { beforeChange: [prepareConcept], beforeDelete: [deleteParts], afterDelete: [deleteFiles] },
  fields: [
    {
      // The bar: status, next step, and history.
      name: "statusPanel",
      type: "ui",
      admin: { components: { Field: "/components/admin/ConceptStatus#ConceptStatus" } },
    },
    {
      // Their order is in lib/concepts/tabs.ts.
      type: "tabs",
      tabs: [
        {
          label: "Conversation",
          admin: { condition: isReviewed },
          // Its panel is below: see ConceptConversation.
          fields: [],
        },
        {
          label: "Details",
          fields: [
            { name: "name", type: "text", required: true, maxLength: 200, access: details },
            {
              name: "description",
              type: "textarea",
              maxLength: 10000,
              access: details,
              admin: { description: "What the product is, who it is for, and how it is used. Add images, a description, or both.", rows: 6 },
            },
            {
              name: "files",
              label: "Images and files",
              labels: { singular: "File", plural: "Files" },
              type: "array",
              maxRows: MAX_FILES,
              access: details,
              admin: {
                initCollapsed: true,
                description: `JPG, PNG, WebP, PDF, SVG, AI, EPS, STEP, DXF, or DWG, up to ${MAX_FILE_MB} MB each. Everyone who uses Product Concepts can open them: add factory quotes under Quotes instead.`,
                components: { RowLabel: "/components/admin/ConceptRowLabel#FileLabel" },
              },
              fields: [
                { name: "file", type: "upload", relationTo: "concept-files", required: true },
                { name: "note", label: "What it shows", type: "text", maxLength: 300 },
                {
                  type: "row",
                  fields: [
                    { name: "standing", label: "Label for the factory", type: "select", required: true, defaultValue: "illustrative", options: [...STANDINGS] },
                    {
                      name: "inSpec",
                      label: "Include in the specification",
                      type: "checkbox",
                      defaultValue: true,
                      admin: { description: "Leave out anything that names the customer." },
                    },
                  ],
                },
                { name: "aiGenerated", type: "checkbox", ...setByServer },
              ],
            },
            {
              type: "collapsible",
              label: "Private details",
              admin: { description: "For MONIP staff. Never sent to the AI; the factory's PDF never names the customer." },
              fields: [
                {
                  type: "row",
                  fields: [
                    { name: "customerName", label: "Customer", type: "text", maxLength: 200, access: details },
                    { name: "targetCost", label: "Target cost per unit (USD)", type: "number", min: 0, access: details },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: "Record",
          admin: { condition: isReviewed },
          fields: [
            {
              name: "openItems",
              label: "Open items",
              labels: { singular: "Open item", plural: "Open items" },
              type: "array",
              access: details,
              admin: {
                condition: isReviewed,
                initCollapsed: true,
                description: "Questions still to answer. Blocking items must be resolved before approval. The AI keeps this list; remove or correct anything that is wrong.",
                components: { RowLabel: "/components/admin/ConceptRowLabel#OpenItemLabel" },
              },
              fields: [
                { name: "text", label: "What is missing", type: "textarea", required: true, maxLength: 500 },
                {
                  type: "row",
                  fields: [
                    { name: "askedOf", label: "Who can answer", type: "select", required: true, defaultValue: "salesperson", options: [...ASKED_OF] },
                    { name: "blocking", type: "checkbox", defaultValue: false },
                  ],
                },
                { name: "byStaff", type: "checkbox", ...setByServer },
              ],
            },
            {
              name: "decisions",
              label: "Decision record",
              hooks: { afterRead: [({ value }) => byKind(value)] },
              labels: { singular: "Entry", plural: "Entries" },
              type: "array",
              access: details,
              admin: {
                condition: isReviewed,
                initCollapsed: true,
                description: "What is agreed, assumed, and recommended so far. The AI keeps it up to date and never changes an entry you edited.",
                components: { RowLabel: "/components/admin/ConceptRowLabel#DecisionLabel" },
              },
              fields: [
                { name: "kind", type: "select", required: true, defaultValue: "decision", options: [...DECISION_KINDS] },
                { name: "text", type: "textarea", required: true, maxLength: 500 },
                { name: "byStaff", type: "checkbox", ...setByServer },
              ],
            },
          ],
        },
        {
          label: "Specification",
          admin: { condition: isReviewed },
          fields: [
            { name: "specPanel", type: "ui", admin: { components: { Field: "/components/admin/ConceptSpecification#ConceptSpecification" } } },
            {
              name: "spec",
              label: "Draft specification",
              type: "group",
              access: details,
              admin: { condition: hasSpec, description: "Written by the AI for the factory. Correct anything that is wrong, then save." },
              fields: [
                { name: "changes", label: "Changes since the last revision", type: "textarea", maxLength: MAX_NOTE, admin: { condition: (data) => data?.revision > 1 } },
                {
                  name: "sections",
                  labels: { singular: "Section", plural: "Sections" },
                  type: "array",
                  maxRows: MAX_SECTIONS,
                  admin: { initCollapsed: true, components: { RowLabel: "/components/admin/ConceptRowLabel#SectionLabel" } },
                  fields: [
                    { name: "title", type: "text", required: true, maxLength: 200 },
                    { name: "text", type: "textarea", required: true, maxLength: MAX_SECTION, admin: { rows: 10, description: 'Start a line with "- " to make a list.' } },
                  ],
                },
                { name: "readiness", label: "Readiness note", type: "textarea", maxLength: MAX_NOTE },
              ],
            },
          ],
        },
        {
          label: "Factory",
          admin: { condition: hasFactoryTab },
          fields: [
            {
              type: "collapsible",
              label: "Factory progress",
              admin: { condition: isAfterApproval },
              fields: [
                {
                  type: "row",
                  fields: [
                    { name: "factoryName", label: "Factory", type: "text", maxLength: 200, access: progress },
                    { name: "sentOn", label: "Date sent", type: "date", access: progress, admin: { date: dayOnly } },
                  ],
                },
                { name: "factoryQuestions", label: "The factory's questions", type: "textarea", maxLength: 10000, access: progress },
                { name: "sampleResults", label: "Sample results", type: "textarea", maxLength: 10000, access: progress },
              ],
            },
            {
              name: "quotes",
              label: "Quotes (admins only)",
              type: "join",
              collection: "concept-quotes",
              on: "concept",
              access: { read: isAdminField },
              admin: { condition: (data) => Boolean(data?.id), defaultColumns: ["factoryName", "amount", "currency", "quantity", "quotedOn"] },
            },
          ],
        },
      ],
    },
    { name: "conversationPanel", type: "ui", admin: { components: { Field: "/components/admin/ConceptConversation#ConceptConversation" } } },
    // Whether nothing it was drafted from has changed since.
    { name: "specIsCurrent", type: "checkbox", ...setByServer },
    {
      name: "status",
      type: "select",
      required: true,
      defaultValue: "draft",
      index: true,
      options: [...CONCEPT_STATUSES],
      access: setByServer.access,
      admin: { components: { Field: inPanel, Cell: "/components/admin/ConceptStatusCell#ConceptStatusCell" } },
    },
    { name: "revision", type: "number", required: true, defaultValue: 1, access: setByServer.access, admin: { components: { Field: inPanel } } },
    // Not required, so a concept outlives a deleted account; submitterName stays.
    { name: "submitter", type: "relationship", relationTo: "users", index: true, ...setByServer },
    { name: "submitterName", label: "Submitted by", type: "text", access: setByServer.access, admin: { components: { Field: inPanel } } },
    // The status to go back to after a hold or a reopening.
    { name: "pausedFrom", type: "select", options: CONCEPT_STATUSES.filter(({ value }) => value !== "onHold" && value !== "closed"), ...setByServer },
    {
      name: "conversation",
      type: "array",
      ...setByServer,
      fields: [
        { name: "from", type: "select", required: true, options: ["staff", "ai"] },
        { name: "at", type: "date", required: true },
        { name: "byName", type: "text" },
        { name: "text", type: "textarea", required: true },
        // Staff's answer as they formatted it; `text` is the same for the AI.
        { name: "rich", type: "richText", editor: answerEditor },
        // The AI found nothing left that blocks approval.
        { name: "ready", type: "checkbox" },
        // A picture the AI offers to draw.
        { name: "imageIdea", type: "textarea" },
      ],
    },
    { name: "outcome", type: "select", options: [...OUTCOMES], ...setByServer },
    {
      name: "history",
      type: "array",
      ...setByServer,
      fields: [
        { name: "action", type: "select", required: true, options: CONCEPT_ACTIONS.map(({ label, value }) => ({ label, value })) },
        { name: "at", type: "date", required: true },
        { name: "by", type: "relationship", relationTo: "users" },
        { name: "byName", type: "text" },
        { name: "comment", type: "textarea" },
      ],
    },
  ],
};
