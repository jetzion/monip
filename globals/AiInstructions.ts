import type { GlobalBeforeChangeHook, GlobalConfig, TextareaField, UIField } from "payload";

import { isPromptOwner, promptOwnerOnly } from "../access/prompt-owner";
import { INSTRUCTIONS, type InstructionsName, MAX_INSTRUCTIONS } from "../lib/concepts/instructions";
import { tryEndpoint } from "../lib/concepts/try-endpoint";
import { refusal } from "../lib/expenses/hooks";

const NAMES = Object.keys(INSTRUCTIONS) as InstructionsName[];

const instructions = (name: InstructionsName, label: string, description: string): TextareaField => ({
  name,
  label,
  type: "textarea",
  maxLength: MAX_INSTRUCTIONS,
  admin: { rows: 28, description },
  // Empty means the original, so clearing the field brings it back.
  hooks: { afterRead: [({ value }) => (value?.trim() ? value : INSTRUCTIONS[name].original)] },
});

/** The rules that always follow, shown for reference. */
const fixedRules = (name: InstructionsName): UIField => ({
  name: `${name}Fixed`,
  type: "ui",
  admin: { components: { Field: { path: "/components/admin/FixedInstructions#FixedInstructions", serverProps: { name } } } },
});

/** Compares answers with the saved and the unsaved text. */
const tryIt = (name: InstructionsName): UIField => ({
  name: `${name}Try`,
  type: "ui",
  admin: { components: { Field: { path: "/components/admin/TryInstructions#TryInstructions", clientProps: { name } } } },
});

/** Every change says why, so the history can be followed. */
const requireNewNote: GlobalBeforeChangeHook = ({ data, originalDoc }) => {
  const isChanged = NAMES.some((name) => name in data && data[name] !== originalDoc?.[name]);
  if (isChanged && (!data.note?.trim() || data.note === originalDoc?.note)) throw refusal("Write what you changed and why, then save again.", 400);
  return data;
};

/** The AI product manager's instructions: seen and edited only by the account in AI_PROMPT_OWNER_EMAIL. */
export const AiInstructions: GlobalConfig = {
  slug: "ai-instructions",
  label: "AI instructions",
  admin: {
    group: "Product Concepts",
    hidden: ({ user }) => !isPromptOwner(user),
    description:
      "Only you can see this page. What you save is used from the next AI answer. Never write customer names, prices, or passwords here. To go back, open Versions and restore one, or empty a field and save to bring back its original text.",
  },
  access: { read: promptOwnerOnly, readVersions: promptOwnerOnly, update: promptOwnerOnly },
  endpoints: [tryEndpoint],
  // Only one person edits this, so there is nobody to lock out.
  lockDocuments: false,
  // Every saved version is kept.
  versions: { max: 0, drafts: false },
  hooks: { beforeChange: [requireNewNote] },
  fields: [
    {
      name: "note",
      label: "What you changed and why",
      type: "text",
      maxLength: 300,
      admin: { description: "Write a new note for each change. It is kept with that version." },
    },
    instructions("questions", "Questions and feedback", "How the AI reviews a concept, asks questions, and keeps the record."),
    fixedRules("questions"),
    tryIt("questions"),
    instructions("specification", "Factory specification", "How the AI drafts the specification for the factory."),
    fixedRules("specification"),
    tryIt("specification"),
  ],
};
