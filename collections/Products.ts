import { statusCell } from "../fields/statusCell";
import type { CollectionBeforeChangeHook, CollectionConfig, FieldHook, TextareaField, TextField, Where } from "payload";

import { isContentEditor, publishedOrContentEditor } from "../access/content";
import { hiddenUnlessContentUser, isContentUser } from "../access/roles";
import { invitationQuestionField } from "../fields/invitationQuestion";
import { slugField } from "../fields/slug";
import { pickProductQuestion } from "../lib/invitation/hooks";
import { describeEndpoint } from "../lib/describe/endpoint";
import { AI_INSTRUCTIONS_MAX_LENGTH, SEO_DESCRIPTION_MAX_LENGTH, SUMMARY_MAX_LENGTH } from "../lib/describe/product-description";
import { autosaveDrafts, livePreview } from "../lib/live-preview";
import { revalidateDeletedProduct, revalidateProduct } from "../hooks/revalidate";

/** Records the first publish time; later publishes keep it. */
const setPublishedAt: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  if (data._status === "published" && !data.publishedAt && !originalDoc?.publishedAt) {
    return { ...data, publishedAt: new Date().toISOString() };
  }
  return data;
};

/** Publishing clears the editor's AI instructions; drafts keep them. */
export const clearOnPublish: FieldHook = ({ data, value }) => (data?._status === "published" ? null : value);

/** Admin-only working notes: never on the public site, API, or chat. */
const aiInstructionsField = (name: string, description: string): TextareaField => ({
  name,
  label: "AI additional instructions",
  type: "textarea",
  maxLength: AI_INSTRUCTIONS_MAX_LENGTH,
  access: { read: ({ req }) => isContentUser(req) },
  hooks: { beforeChange: [clearOnPublish], beforeDuplicate: [() => null] },
  admin: { description: `Optional. ${description} Cleared when the product is published.` },
});

const listField = (name: string, label: string, description: string) => ({
  name,
  label,
  type: "text" as const,
  hasMany: true,
  admin: { description },
});

const baseSlugField = slugField("name");

/** Slug that follows the product name as the editor types it. */
const productSlugField: TextField = {
  ...baseSlugField,
  admin: {
    ...baseSlugField.admin,
    description:
      "Used in the page URL. Fills in from the name as you type; you can edit it. Changing it later breaks existing links.",
    components: { Field: "/components/admin/SlugField#SlugField" },
  },
};

export const Products: CollectionConfig = {
  slug: "products",
  admin: {
    group: "Website",
    components: { beforeListTable: ["/components/admin/EmptyListHint#EmptyListHint"] },
    hidden: hiddenUnlessContentUser,
    useAsTitle: "name",
    defaultColumns: ["name", "primaryImage", "category", "featured", "_status", "updatedAt"],
    description:
      "Product samples shown in the public catalog. Only published products are visible on the site.",
    livePreview: livePreview((data) => (data.slug ? `/products/${data.slug}` : null)),
  },
  versions: autosaveDrafts,
  endpoints: [describeEndpoint],
  access: {
    read: publishedOrContentEditor,
    create: isContentEditor,
    update: isContentEditor,
    delete: isContentEditor,
  },
  hooks: {
    beforeChange: [setPublishedAt, pickProductQuestion],
    afterChange: [revalidateProduct],
    afterDelete: [revalidateDeletedProduct],
  },
  fields: [
    statusCell,
    {
      name: "name",
      type: "text",
      required: true,
      hooks: { beforeDuplicate: [({ value }) => (typeof value === "string" ? `${value} (copy)` : value)] },
      admin: { components: { Field: "/components/admin/NameField#NameField" } },
    },
    productSlugField,
    {
      name: "featured",
      type: "checkbox",
      defaultValue: false,
      hooks: { beforeDuplicate: [() => false] },
      admin: {
        position: "sidebar",
        description: "Show this product on the homepage, which shows the 4 most recently published featured products.",
        components: { Cell: "/components/admin/YesNoCell#YesNoCell" },
      },
    },
    {
      name: "publishedAt",
      type: "date",
      hooks: { beforeDuplicate: [() => null] },
      admin: {
        position: "sidebar",
        description: "Set automatically on first publish.",
      },
    },
    invitationQuestionField,
    {
      type: "tabs",
      tabs: [
        {
          label: "Content",
          fields: [
            aiInstructionsField(
              "aiInstructions",
              "Extra guidance for the AI buttons below, e.g. tone or points to stress. Facts you give here are used as product information.",
            ),
            {
              name: "summarizeWithAi",
              type: "ui",
              admin: {
                components: {
                  Field: {
                    path: "/components/admin/DescribeProductButton#DescribeProductButton",
                    clientProps: { targets: ["summary"] },
                  },
                },
              },
            },
            {
              name: "summary",
              type: "textarea",
              required: true,
              maxLength: SUMMARY_MAX_LENGTH,
              admin: { description: "One or two sentences shown on product cards." },
            },
            {
              name: "describeWithAi",
              type: "ui",
              admin: { components: { Field: "/components/admin/DescribeProductButton#DescribeProductButton" } },
            },
            {
              name: "description",
              type: "richText",
            },
            {
              name: "primaryImage",
              type: "upload",
              relationTo: "media",
              required: true,
              admin: { description: "Main image used on cards and at the top of the page." },
            },
            {
              name: "gallery",
              type: "upload",
              relationTo: "media",
              hasMany: true,
              admin: { description: "Additional images. Drag to reorder." },
            },
          ],
        },
        {
          label: "Details",
          fields: [
            {
              name: "category",
              type: "relationship",
              relationTo: "categories",
              required: true,
              filterOptions: { parent: { exists: false } },
            },
            {
              name: "subcategory",
              type: "relationship",
              relationTo: "categories",
              admin: {
                description: "Optional. Must belong to the selected category.",
                condition: (_, siblingData) => Boolean(siblingData?.category),
              },
              filterOptions: ({ siblingData }): Where => ({
                parent: { equals: (siblingData as { category?: number })?.category },
              }),
            },
            listField("tags", "Tags", "Keywords used for search."),
            listField("materials", "Materials", "For example: stainless steel, recycled PET."),
            listField(
              "customizationOptions",
              "Customization options",
              "For example: laser engraving, full-color print.",
            ),
            listField("applications", "Industries / applications", "Markets or uses."),
            {
              name: "labels",
              type: "select",
              hasMany: true,
              options: [
                { label: "New", value: "new" },
                { label: "Sustainable", value: "sustainable" },
              ],
              admin: { description: "Only apply a label when it is accurate and approved." },
            },
            {
              name: "specifications",
              type: "array",
              labels: { singular: "Specification", plural: "Specifications" },
              admin: { description: "Public specifications only, e.g. Dimensions: 10 x 8 cm." },
              fields: [
                { name: "label", type: "text", required: true },
                { name: "value", type: "text", required: true },
              ],
            },
          ],
        },
        {
          label: "SEO",
          fields: [
            {
              name: "seo",
              type: "group",
              label: false,
              fields: [
                aiInstructionsField(
                  "aiInstructions",
                  "Extra guidance for the AI button below, added to its standard SEO instructions for both the title and the description, e.g. a keyword to lead with.",
                ),
                {
                  name: "writeSeoWithAi",
                  type: "ui",
                  admin: {
                    components: {
                      Field: {
                        path: "/components/admin/DescribeProductButton#DescribeProductButton",
                        clientProps: { targets: ["seoTitle", "seoDescription"], label: "SEO title and description" },
                      },
                    },
                  },
                },
                {
                  name: "title",
                  type: "text",
                  admin: { description: "Defaults to the product name." },
                },
                {
                  name: "description",
                  type: "textarea",
                  maxLength: SEO_DESCRIPTION_MAX_LENGTH,
                  admin: { description: "Defaults to the summary." },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};
