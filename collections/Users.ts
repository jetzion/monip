import type { CollectionBeforeChangeHook, CollectionConfig, TextFieldSingleValidation } from "payload";

import { editTabsForAdminsAndEditors, hiddenUnlessContentUser, isAdmin, isAdminField, isAdminOrSelf } from "../access/roles";
import { isTimeZone } from "../lib/training/time";
import { blockInactiveLogin, phoneError, signOutWhenTurnedOff } from "../lib/users/account";

const validTimeZone: TextFieldSingleValidation = (value) =>
  !value || isTimeZone(value) || 'Use a time zone name such as "Europe/London" or "America/New_York".';

/** Keeps the full name from First and Last name whenever either is saved. */
const setName: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  if (!("firstName" in data) && !("lastName" in data)) return data;
  const first = data.firstName ?? originalDoc?.firstName ?? "";
  const last = data.lastName ?? originalDoc?.lastName ?? "";
  return { ...data, name: `${first} ${last}`.trim() || null };
};

/** Makes the first account an admin so someone can manage users. */
const ensureFirstUserIsAdmin: CollectionBeforeChangeHook = async ({
  data,
  operation,
  req,
}) => {
  if (operation !== "create") return data;
  const { totalDocs } = await req.payload.count({ collection: "users", req });
  return totalDocs === 0 ? { ...data, role: "admin" } : data;
};

export const Users: CollectionConfig = {
  slug: "users",
  admin: {
    group: "Settings",
    // Trainers reach their own account from the avatar menu, not the navigation.
    hidden: hiddenUnlessContentUser,
    components: { views: { edit: editTabsForAdminsAndEditors } },
    useAsTitle: "email",
    defaultColumns: ["email", "firstName", "lastName", "role"],
  },
  auth: true,
  access: {
    create: isAdmin,
    read: isAdminOrSelf,
    update: isAdminOrSelf,
    delete: isAdmin,
  },
  hooks: {
    beforeChange: [ensureFirstUserIsAdmin, setName, signOutWhenTurnedOff],
    beforeLogin: [blockInactiveLogin],
    // A person's Training Planner plan goes with them (its owner is required).
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({ collection: "training-plans", where: { owner: { equals: id } }, req, overrideAccess: true });
      },
    ],
  },
  fields: [
    // Shown above Email and password on the user page (custom.scss, `.collection-edit--users`).
    {
      type: "row",
      fields: [
        { name: "firstName", label: "First name", type: "text", admin: { width: "50%" } },
        { name: "lastName", label: "Last name", type: "text", admin: { width: "50%" } },
      ],
    },
    {
      type: "row",
      fields: [
        {
          name: "title",
          label: "Title",
          type: "text",
          admin: { width: "50%", description: "Job title, for example Training Manager." },
        },
        {
          name: "role",
          type: "select",
          required: true,
          defaultValue: "editor",
          saveToJWT: true,
          options: [
            { label: "Admin", value: "admin" },
            { label: "Editor", value: "editor" },
            { label: "Trainer", value: "trainer" },
            { label: "Supervisor", value: "supervisor" },
            { label: "Employee", value: "employee" },
          ],
          admin: {
            width: "50%",
            description:
              "Admins manage users. Editors manage site content. Trainers use the Training Schedule and its tools. Supervisors schedule all trainers and view the training settings without changing them. Employees see only their own account.",
          },
          access: {
            create: isAdminField,
            update: isAdminField,
          },
        },
      ],
    },
    {
      type: "row",
      fields: [
        {
          name: "phone",
          label: "Phone",
          type: "text",
          validate: (value: string | null | undefined) => phoneError(value),
          admin: { width: "50%", description: "Work phone, for example +1 305 555 0100. Seen only by admins and this user." },
        },
        {
          name: "office",
          label: "Office",
          type: "relationship",
          relationTo: "offices",
          admin: { width: "50%", description: "The MONIP office this person works from." },
        },
      ],
    },
    {
      type: "row",
      fields: [
        {
          name: "timeZone",
          label: "Time zone",
          type: "text",
          validate: validTimeZone,
          admin: {
            width: "50%",
            description: "Your own time zone. Type a city to find it. Training session details then also show the time in it.",
            components: { Field: "/components/admin/TimeZoneField#TimeZoneField" },
          },
        },
        {
          name: "photo",
          label: "Photo",
          type: "upload",
          relationTo: "profile-photos",
          admin: { width: "50%", description: "Shown in the account menu instead of initials. JPEG, PNG, or WebP; cropped square." },
        },
      ],
    },
    {
      name: "active",
      label: "Active",
      type: "checkbox",
      defaultValue: true,
      access: { create: isAdminField, update: isAdminField },
      admin: {
        position: "sidebar",
        description: "Turn off to stop this person signing in; they are signed out everywhere. The account and its history stay.",
      },
    },
    {
      name: "trainer",
      label: "Trainer record",
      type: "relationship",
      relationTo: "trainers",
      unique: true,
      access: { create: isAdminField, update: isAdminField },
      admin: {
        position: "sidebar",
        condition: (data) => data?.role === "trainer",
        description: "This person's record under Trainers.",
      },
    },
    {
      name: "adminNotes",
      label: "Admin notes",
      type: "textarea",
      access: { read: isAdminField, create: isAdminField, update: isAdminField },
      admin: { position: "sidebar", description: "Private: only admins see these notes." },
    },
    // The full name, kept from First and Last name on save (avatar initials, display).
    { name: "name", type: "text", admin: { hidden: true } },
  ],
};
