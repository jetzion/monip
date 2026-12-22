import type { CollectionBeforeChangeHook, CollectionConfig } from "payload";

import { editTabsForAdminsAndEditors, isAdmin, isTraining } from "../access/roles";
import { TRAINER_COLOR_OPTIONS } from "../lib/admin/initials";
import { keepBookedTrainer } from "../lib/training/hooks";

/** Keeps the full name used as the title and in the trainer dropdown. */
const setName: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  const first = data.firstName ?? originalDoc?.firstName;
  const last = data.lastName ?? originalDoc?.lastName;
  return { ...data, name: `${first} ${last}`.trim() };
};

/** People who deliver product training on cruises. Admins manage them; trainers can view them. */
export const Trainers: CollectionConfig = {
  slug: "trainers",
  labels: { singular: "Trainer", plural: "Trainers" },
  admin: {
    group: "Training",
    components: { views: { edit: editTabsForAdminsAndEditors }, beforeList: ["/components/admin/TrainingNav#TrainingNavBeforeList"] },
    useAsTitle: "name",
    defaultColumns: ["firstName", "lastName", "homeBase", "maxDaysPerMonth", "canJoinCruises"],
    description: "Trainers available in the Training Schedule. Admins manage them; trainers can view them.",
  },
  defaultSort: ["lastName", "firstName"],
  access: {
    read: isTraining,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  hooks: {
    beforeChange: [setName],
    beforeDelete: [keepBookedTrainer],
  },
  fields: [
    {
      type: "row",
      fields: [
        {
          name: "firstName",
          label: "First name",
          type: "text",
          required: true,
          admin: { components: { Cell: "/components/admin/TrainerNameCell#TrainerNameCell" } },
        },
        { name: "lastName", label: "Last name", type: "text", required: true },
      ],
    },
    { name: "name", type: "text", admin: { hidden: true } },
    {
      name: "color",
      label: "Color",
      type: "select",
      options: TRAINER_COLOR_OPTIONS.map(({ value, label }) => ({ value, label })),
      admin: {
        components: { Field: "/components/admin/ColorSwatchField#ColorSwatchField" },
        description: "Color of the trainer's initials circle on the Training Schedule calendar, the Trainers list, and the training report, and of the dot beside their name in trainer dropdowns. Automatic picks one for you.",
      },
    },
    {
      type: "row",
      fields: [
        {
          name: "homeBase",
          label: "Home base",
          type: "relationship",
          relationTo: "port-time-zones",
          admin: {
            description: "The trainer's nearest start port. The training planner counts sessions elsewhere as travel.",
          },
        },
        {
          name: "maxDaysPerMonth",
          label: "Maximum training days per month",
          type: "number",
          min: 1,
          max: 31,
          admin: { step: 1, description: "Used by the training planner. Leave empty for no limit.", components: { Cell: "/components/admin/DayLimitCell#DayLimitCell" } },
        },
      ],
    },
    {
      name: "canJoinCruises",
      label: "Can join cruises",
      type: "checkbox",
      defaultValue: true,
      admin: { description: "Only trainers who can join cruises are suggested for onboarding training.", components: { Cell: "/components/admin/YesNoCell#YesNoCell" } },
    },
  ],
};
