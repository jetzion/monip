import { statusCell } from "../fields/statusCell";
import type { CollectionConfig } from "payload";

import { isContentEditor, publishedOrContentEditor } from "../access/content";
import { hiddenUnlessContentUser } from "../access/roles";
import { slugField } from "../fields/slug";
import { autosaveDrafts, livePreview } from "../lib/live-preview";
import { revalidateSite, revalidateSiteOnDelete } from "../hooks/revalidate";

export const Services: CollectionConfig = {
  slug: "services",
  admin: {
    group: "Website",
    components: { beforeListTable: ["/components/admin/EmptyListHint#EmptyListHint"] },
    hidden: hiddenUnlessContentUser,
    useAsTitle: "title",
    defaultColumns: ["title", "sortOrder", "_status", "updatedAt"],
    description:
      "Services shown on the Services page. The page and its menu link appear once at least one service is published.",
    livePreview: livePreview(() => "/services"),
  },
  defaultSort: "sortOrder",
  versions: autosaveDrafts,
  access: {
    read: publishedOrContentEditor,
    create: isContentEditor,
    update: isContentEditor,
    delete: isContentEditor,
  },
  hooks: {
    afterChange: [revalidateSite],
    afterDelete: [revalidateSiteOnDelete],
  },
  fields: [
    statusCell,
    { name: "title", type: "text", required: true },
    slugField(),
    {
      name: "sortOrder",
      type: "number",
      defaultValue: 0,
      admin: { position: "sidebar", description: "Lower numbers appear first." },
    },
    {
      name: "summary",
      type: "textarea",
      required: true,
      maxLength: 300,
      admin: { description: "A short description shown at the top of the service section." },
    },
    { name: "body", type: "richText" },
    { name: "image", type: "upload", relationTo: "media" },
  ],
};
