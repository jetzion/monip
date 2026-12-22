import { statusCell } from "../fields/statusCell";
import type { CollectionConfig } from "payload";

import { isContentEditor, publishedOrContentEditor } from "../access/content";
import { hiddenUnlessContentUser } from "../access/roles";
import { inlineRichTextField } from "../fields/inlineRichText";
import { invitationQuestionField } from "../fields/invitationQuestion";
import { slugField } from "../fields/slug";
import { revalidateSite, revalidateSiteOnDelete } from "../hooks/revalidate";
import { pickStoryQuestion } from "../lib/invitation/hooks";
import { autosaveDrafts, livePreview } from "../lib/live-preview";

export const SuccessStories: CollectionConfig = {
  slug: "success-stories",
  labels: { singular: "Success story", plural: "Success stories" },
  admin: {
    group: "Website",
    components: { beforeListTable: ["/components/admin/EmptyListHint#EmptyListHint"] },
    hidden: hiddenUnlessContentUser,
    useAsTitle: "title",
    defaultColumns: ["featuredImage", "title", "industry", "_status"],
    description:
      "Stories shown on the Success Stories page, in this order. Drag the handle on the left to reorder. Only published stories are visible on the site.",
    livePreview: livePreview((data) => (data.slug ? `/success-stories/${data.slug}` : null)),
  },
  // Drag-and-drop ordering in the list; adds a hidden `_order` field.
  orderable: true,
  defaultSort: "_order",
  versions: autosaveDrafts,
  access: {
    read: publishedOrContentEditor,
    create: isContentEditor,
    update: isContentEditor,
    delete: isContentEditor,
  },
  // Stories change the navigation (shown only when one is published), so refresh every page.
  hooks: {
    beforeChange: [pickStoryQuestion],
    afterChange: [revalidateSite],
    afterDelete: [revalidateSiteOnDelete],
  },
  fields: [
    statusCell,
    {
      name: "title",
      type: "text",
      required: true,
      hooks: { beforeDuplicate: [({ value }) => (typeof value === "string" ? `${value} (copy)` : value)] },
    },
    slugField("title"),
    {
      name: "publicationDate",
      type: "date",
      admin: {
        position: "sidebar",
        date: { pickerAppearance: "dayOnly" },
        description: "Optional. Shown on the story card and page.",
      },
    },
    invitationQuestionField,
    {
      type: "tabs",
      tabs: [
        {
          label: "Content",
          fields: [
            inlineRichTextField({
              name: "summary",
              maxLength: 1200,
              admin: {
                description:
                  "Shown in full on the story page, wrapping around the featured image, and as a short preview on the story card, at most 1,200 characters. Press Enter for a new paragraph; select text to make it bold, italic, or a link.",
              },
            }),
            {
              name: "featuredImage",
              type: "upload",
              relationTo: "media",
              required: true,
              admin: { description: "Approved project photo used on the card and at the top of the page." },
            },
            {
              name: "body",
              type: "richText",
              admin: {
                description: "The full story, for example: the challenge, the solution, and the result.",
              },
            },
            {
              name: "gallery",
              type: "upload",
              relationTo: "media",
              hasMany: true,
              admin: { description: "Additional approved project photos. Drag to reorder." },
            },
          ],
        },
        {
          label: "Details",
          fields: [
            {
              name: "industry",
              label: "Industry or project category",
              type: "text",
              admin: { description: "Optional, for example: Hospitality, Retail, Corporate events." },
            },
            {
              name: "customerName",
              type: "text",
              admin: { description: "Optional. Shown only when the approval box below is ticked." },
            },
            {
              name: "customerApproved",
              label: "Customer approved for public display",
              type: "checkbox",
              defaultValue: false,
              admin: {
                description: "Tick only when MONIP has written approval to name this customer.",
                condition: (_, siblingData) => Boolean(siblingData?.customerName),
              },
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
                { name: "title", type: "text", admin: { description: "Defaults to the story title." } },
                {
                  name: "description",
                  type: "textarea",
                  maxLength: 160,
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
