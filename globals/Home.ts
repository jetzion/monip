import type { GlobalConfig, GroupField, NumberFieldSingleValidation, Tab } from "payload";
import { array, number } from "payload/shared";

import type { Home as HomeData } from "../payload-types";

import { isContentEditor, publishedOrContentEditor } from "../access/content";
import { hiddenUnlessContentUser } from "../access/roles";
import { sectionColors } from "../fields/sectionColors";
import { revalidateHome } from "../hooks/revalidate";
import { autosaveDrafts, livePreview } from "../lib/live-preview";

const label = (name: string, defaultValue: string, description?: string) => ({
  name,
  type: "text" as const,
  required: true,
  maxLength: 40,
  defaultValue,
  admin: { description },
});

/** A sentence or two shown under a section's heading; starts with example text for MONIP to replace. */
const intro = (defaultValue: string) => ({
  name: "intro",
  type: "textarea" as const,
  maxLength: 200,
  defaultValue,
  admin: { description: "A sentence or two under the heading. Leave empty to show none." },
});

/**
 * A homepage section as its own tab. The group keeps its name, so the stored
 * data is unchanged; its description moves to the tab and its label is hidden,
 * since the tab already names the section.
 */
const sectionTab = (label: string, group: GroupField): Tab => ({
  label,
  description: group.admin?.description,
  fields: [{ ...group, label: false, admin: { ...group.admin, description: undefined } }],
});

type HeroFields = HomeData["hero"];

/** Homepage copy. Featured products come from the Products "Featured" checkbox. */
export const Home: GlobalConfig = {
  slug: "home",
  label: "Home page",
  admin: {
    group: "Website",
    hidden: hiddenUnlessContentUser,
    description:
      "Text on the homepage. Link destinations are fixed; featured products are chosen on each product.",
    livePreview: livePreview(() => "/"),
  },
  versions: autosaveDrafts,
  access: {
    read: publishedOrContentEditor,
    update: isContentEditor,
  },
  hooks: {
    afterChange: [revalidateHome],
  },
  fields: [
    {
      type: "tabs",
      tabs: [
        sectionTab("Hero", {
          name: "hero",
          type: "group",
          label: "Hero (top of the page)",
          fields: [
            {
              name: "headline",
              type: "text",
              required: true,
              maxLength: 80,
              defaultValue: "Merchandising and product sourcing for business",
            },
            {
              name: "intro",
              type: "textarea",
              required: true,
              maxLength: 400,
              defaultValue:
                "MONIP Group brings together global sourcing expertise, creative product development, and strategic merchandising to help cruise lines and retail businesses stand out in competitive markets. We go beyond finding products.",
            },
            label("contactButtonLabel", "Discuss a project", "Gold button to the Contact page, shown first."),
            label("productsButtonLabel", "Explore products", "Outlined button to the Products page, shown second."),
            {
              name: "background",
              type: "radio",
              required: true,
              defaultValue: "video",
              options: [
                { label: "Video", value: "video" },
                { label: "Images (slideshow)", value: "images" },
              ],
              admin: {
                layout: "horizontal",
                description: "What plays behind the headline. Text stays on a dark overlay so it remains readable.",
              },
            },
            {
              name: "video",
              type: "upload",
              relationTo: "media",
              filterOptions: { mimeType: { equals: "video/mp4" } },
              admin: {
                condition: (_, sibling) => sibling?.background === "video",
                description:
                  "MP4 video, muted and looped. Keep it short (10 to 20 seconds) and small (under 10 MB). Leave empty to use the built-in decoration video.",
              },
            },
            {
              name: "slides",
              type: "array",
              label: "Slideshow images",
              labels: { singular: "Image", plural: "Images" },
              maxRows: 6,
              // A custom validate replaces the built-in one (maxRows), so call it first.
              validate: (value, options) => {
                const rows = array(value, options);
                if (rows !== true) return rows;
                const { background } = options.siblingData as { background?: string };
                return background !== "images" || (value?.length ?? 0) > 0 || "Add at least one image, or choose Video.";
              },
              admin: {
                condition: (_, sibling) => sibling?.background === "images",
                description: "Up to 6 JPG or PNG images, shown in this order. Drag to reorder.",
              },
              fields: [
                {
                  type: "row",
                  fields: [
                    {
                      name: "image",
                      type: "upload",
                      relationTo: "media",
                      required: true,
                      filterOptions: { mimeType: { in: ["image/jpeg", "image/png"] } },
                      admin: { width: "70%" },
                    },
                    {
                      name: "seconds",
                      type: "number",
                      label: "Display time (seconds)",
                      required: true,
                      defaultValue: 6,
                      min: 2,
                      max: 30,
                      admin: { width: "30%", step: 1 },
                    },
                  ],
                },
              ],
            },
            {
              name: "transition",
              type: "select",
              required: true,
              defaultValue: "fade",
              options: [
                { label: "Fade", value: "fade" },
                { label: "Scale & Zoom", value: "zoom" },
                { label: "Slide-In", value: "slide" },
              ],
              admin: {
                condition: (_, sibling) => sibling?.background === "images",
                description: "How each image replaces the previous one.",
              },
            },
            {
              type: "row",
              admin: { condition: (_, sibling) => sibling?.background === "images" },
              fields: [
                {
                  name: "transitionSeconds",
                  type: "number",
                  label: "Transition time (seconds)",
                  required: true,
                  defaultValue: 1.2,
                  min: 0.3,
                  max: 3,
                  // A custom validate replaces the built-in one (min, max), so call it first.
                  validate: ((value, options) => {
                    const base = number(value, options);
                    if (base !== true) return base;
                    const siblingData = options.siblingData as Partial<HeroFields>;
                    if (siblingData.background !== "images" || typeof value !== "number") return true;
                    const shortest = Math.min(...(siblingData.slides ?? []).map((slide) => slide.seconds));
                    return value < shortest || "Must be shorter than every image's display time.";
                  }) satisfies NumberFieldSingleValidation,
                  admin: {
                    width: "50%",
                    step: 0.1,
                    description: "How long each change takes, 0.3 to 3 seconds. Must be shorter than every display time.",
                  },
                },
                {
                  name: "overlayOpacity",
                  type: "number",
                  label: "Mask opacity (%)",
                  required: true,
                  defaultValue: 100,
                  min: 0,
                  max: 100,
                  admin: {
                    width: "50%",
                    step: 5,
                    description:
                      "Strength of the dark mask over the images. Lower shows more of the image but makes the white text harder to read; check the result in Live Preview.",
                  },
                },
              ],
            },
          ],
        }),
        sectionTab("Client logos", {
          name: "clients",
          type: "group",
          label: "Client logos",
          admin: {
            description: "The scrolling strip of client logos under the hero. Logos and their order are set in Clients.",
          },
          fields: [intro("Cruise lines and retailers we develop, source and merchandise products for.")],
        }),
        sectionTab("How we work", {
          name: "process",
          type: "group",
          label: "How we work",
          admin: {
            description:
              "MONIP's process as a cycle under the client logos: one numbered card per step, each with its service's photo and a link to it, the last leading back to the first. The section appears only when it has its 4 steps.",
          },
          fields: [
            {
              name: "heading",
              type: "text",
              required: true,
              maxLength: 60,
              defaultValue: "How we work",
            },
            intro(
              "Four connected steps, from strategy to the shelf: we plan the range, design it, source it, and help you sell it.",
            ),
            {
              name: "steps",
              type: "array",
              minRows: 4,
              maxRows: 4,
              labels: { singular: "Step", plural: "Steps" },
              admin: { description: "Exactly 4 steps, in order (drag to reorder); the 4th leads back to the 1st. Leave empty to hide the section." },
              fields: [
                {
                  name: "service",
                  type: "relationship",
                  relationTo: "services",
                  required: true,
                  // ID only: the page loads published services itself.
                  maxDepth: 0,
                  admin: { description: "Gives the card its photo and link. Only published services appear." },
                },
                {
                  name: "title",
                  type: "text",
                  required: true,
                  maxLength: 30,
                  admin: { description: 'Shown on the card; can differ from the service name (e.g. "Merchandising").' },
                },
                { name: "description", type: "textarea", required: true, maxLength: 160 },
              ],
            },
            sectionColors,
          ],
        }),
        sectionTab("Featured products", {
          name: "featuredCarousel",
          type: "group",
          label: "Featured products carousel",
          admin: {
            description:
              "Featured products (ticked on each product, newest first) roll through a carousel. With fewer than 6 they show as a grid instead. Visitors can pause it, drag it, or use the arrows.",
          },
          fields: [
            intro(
              "A selection of product samples we have designed and sourced. Ask us for something similar, made for your brand.",
            ),
            {
              type: "row",
              fields: [
                {
                  name: "autoplay",
                  label: "Roll automatically",
                  type: "checkbox",
                  defaultValue: true,
                  admin: { width: "50%", description: "Never for visitors who have reduced motion turned on." },
                },
                {
                  name: "seconds",
                  label: "Seconds per product",
                  type: "number",
                  required: true,
                  defaultValue: 5,
                  min: 3,
                  max: 10,
                  admin: { width: "50%", step: 1, description: "How long each product stays in the centre, 3 to 10." },
                },
              ],
            },
            sectionColors,
          ],
        }),
        sectionTab("Success story", {
          name: "spotlight",
          type: "group",
          label: "Success story spotlight",
          admin: {
            description:
              "One success story shown large under How we work: its featured image, title, and summary, with a link to the full story. Visitors see it only when the chosen story is published.",
          },
          fields: [
            {
              name: "heading",
              type: "text",
              required: true,
              maxLength: 60,
              defaultValue: "Success story",
            },
            intro("A look at one project from start to finish: the challenge, what we did, and the result."),
            {
              name: "story",
              type: "relationship",
              relationTo: "success-stories",
              // ID only: the page loads the published story itself.
              maxDepth: 0,
              admin: { description: "Leave empty to hide the section. Write the summary as challenge, what MONIP did, and the result." },
            },
            sectionColors,
          ],
        }),
      ],
    },
  ],
};
