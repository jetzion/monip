import type { Access, CollectionConfig } from "payload";

import { isTrainingUser } from "../access/roles";

/** Each person reads and changes only their own plan. */
const ownPlan: Access = ({ req }) => (isTrainingUser(req) && req.user ? { owner: { equals: req.user.id } } : false);

/**
 * Each person's current plan from the Training Planner (/admin/training-planner),
 * replaced by their next recommendation; one per user, so planners do not replace
 * each other's plans. Read and saved through the planner endpoints on the
 * Training plan global. Not in the admin menu.
 */
export const TrainingPlans: CollectionConfig = {
  slug: "training-plans",
  labels: { singular: "Training plan", plural: "Training plans" },
  admin: { hidden: true },
  access: {
    read: ownPlan,
    create: ({ req }) => isTrainingUser(req),
    update: ownPlan,
    delete: ownPlan,
  },
  hooks: {
    // The plan always belongs to whoever saves it.
    beforeChange: [({ data, req, operation }) => (operation === "create" && req.user ? { ...data, owner: req.user.id } : data)],
  },
  fields: [
    { name: "owner", type: "relationship", relationTo: "users", required: true, unique: true, index: true, access: { update: () => false } },
    { name: "current", type: "json" },
  ],
};
