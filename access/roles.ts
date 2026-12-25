import type { Access, FieldAccess, PayloadRequest, Where } from "payload";

export type Role = "admin" | "editor" | "trainer" | "employee" | "supervisor";

const roleOf = (req: PayloadRequest): Role | null => (req.user?.collection === "users" ? (req.user.role as Role) : null);

const userRole = (user: unknown) => (user as { role?: string } | null)?.role;

/** True when the request comes from a logged-in admin. */
export const isAdminUser = (req: PayloadRequest): boolean => roleOf(req) === "admin";

/** Roles that see the Training Schedule and its tools (Supervisors view some of them only). */
export const TRAINING_ROLES: readonly string[] = ["admin", "trainer", "supervisor"];

/** True for admins, trainers, and supervisors: the Training Schedule and its tools. */
export const isTrainingUser = (req: PayloadRequest): boolean => TRAINING_ROLES.includes(roleOf(req) ?? "");

/** True for admins and trainers: sailing Arrival and Departure, port travel rates, planning cost rates. Supervisors only view these. */
export const isAdminOrTrainerUser = (req: PayloadRequest): boolean => roleOf(req) === "admin" || roleOf(req) === "trainer";

/** True for admins and editors: website content. No other role has content access. */
export const isContentUser = (req: PayloadRequest): boolean => roleOf(req) === "admin" || roleOf(req) === "editor";

export const isAdmin: Access = ({ req }) => isAdminUser(req);

export const isTraining: Access = ({ req }) => isTrainingUser(req);

export const isAdminOrTrainer: Access = ({ req }) => isAdminOrTrainerUser(req);

/** Admins and supervisors: Training preferences (trainers view them). */
export const isAdminOrSupervisor: Access = ({ req }) => roleOf(req) === "admin" || roleOf(req) === "supervisor";

export const isAdminField: FieldAccess = ({ req }) => isAdminUser(req);

/** Everyone but editors claims expenses. */
export const claimsExpenses = (req: PayloadRequest): boolean => {
  const role = roleOf(req);
  return role !== null && role !== "editor";
};

/** Everyone but editors uses Product Concepts. */
export const usesConcepts = claimsExpenses;

/**
 * Who sees expense reports and receipts, by the field holding whose they are: admins
 * all; supervisors also trainers' and employees' once submitted (not drafts);
 * everyone else only their own.
 */
export const expensesReadableBy =
  (person: "claimant" | "owner", status: "status" | "reportStatus"): Access =>
  ({ req }) => {
    if (isAdminUser(req)) return true;
    if (!claimsExpenses(req) || !req.user) return false;
    const own: Where = { [person]: { equals: req.user.id } };
    if (roleOf(req) !== "supervisor") return own;
    return { or: [own, { and: [{ [`${person}.role`]: { in: ["trainer", "employee"] } }, { [status]: { not_equals: "draft" } }] }] };
  };

/** Hides website content (and Users) in the admin menu from everyone but admins and editors. */
export const hiddenUnlessContentUser = ({ user }: { user: unknown }) => !["admin", "editor"].includes(userRole(user) ?? "");

/** Admins see every user; everyone else sees only themselves. */
export const isAdminOrSelf: Access = ({ req }) => {
  if (isAdminUser(req)) return true;
  if (!req.user) return false;
  return { id: { equals: req.user.id } };
};

/** Shows a document tab (such as Edit or API) to admins and editors only. */
export const forAdminsAndEditors = ({ req }: { req: PayloadRequest }) => isContentUser(req);

/** A record page's Edit and API tabs, for admins and editors only (admin.components.views.edit). */
export const editTabsForAdminsAndEditors = {
  default: { tab: { condition: forAdminsAndEditors } },
  api: { tab: { condition: forAdminsAndEditors } },
};
