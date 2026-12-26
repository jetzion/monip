import type { Access, CollectionBeforeChangeHook } from "payload";

import { refusal } from "../lib/expenses/hooks";
import { isAdminUser } from "./roles";

/** The one account that sees and edits the AI instructions. Set on the server, so no admin can grant it. */
const ownerEmail = () => process.env.AI_PROMPT_OWNER_EMAIL?.trim().toLowerCase();

const isOwnerEmail = (email: unknown) => Boolean(ownerEmail()) && typeof email === "string" && email.trim().toLowerCase() === ownerEmail();

/** True for the account named in AI_PROMPT_OWNER_EMAIL; for nobody when it is not set. */
export const isPromptOwner = (user: unknown): boolean => {
  const { collection, email } = (user ?? {}) as { collection?: string; email?: string };
  return collection === "users" && isOwnerEmail(email);
};

export const promptOwnerOnly: Access = ({ req }) => isPromptOwner(req.user);

const notTheOwner = () => (ownerEmail() ? { email: { not_equals: ownerEmail() } } : true);

/** Admins change every account but the prompt owner's (they could sign in as them); everyone changes their own. */
export const canUpdateUser: Access = ({ req }) => {
  if (!req.user) return false;
  if (isAdminUser(req) && !isPromptOwner(req.user)) return notTheOwner();
  return isAdminUser(req) || { id: { equals: req.user.id } };
};

/** Admins delete every account but the prompt owner's. */
export const canDeleteUser: Access = ({ req }) => isAdminUser(req) && notTheOwner();

/** Nobody signed in can give an account the prompt owner's email. */
export const keepOwnerEmail: CollectionBeforeChangeHook = ({ data, originalDoc, req }) => {
  if (req.user && isOwnerEmail(data.email) && !isOwnerEmail(originalDoc?.email)) throw refusal("This email address cannot be used.", 400);
  return data;
};
