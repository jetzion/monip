import type { GlobalConfig } from "payload";

import { isTraining } from "../access/roles";
import { interpretEndpoint, summarizeEndpoint } from "../lib/training/planner/ai";
import { acceptEndpoint, clearEndpoint, denied, editEndpoint, pricesEndpoint, recommendEndpoint } from "../lib/training/planner/endpoints";

/**
 * Hosts the Training Planner's endpoints (/api/globals/training-plan/...). Each
 * person's plan is stored in Training plans (one per user); `current` held the one
 * shared plan before that and is no longer used. Not in the admin menu.
 */
export const TrainingPlan: GlobalConfig = {
  slug: "training-plan",
  label: "Training plan",
  admin: { hidden: true },
  access: {
    read: isTraining,
    // Nothing writes `current` any more; plans are saved through the endpoints into Training plans.
    update: () => false,
  },
  endpoints: [recommendEndpoint, acceptEndpoint, editEndpoint, pricesEndpoint, clearEndpoint, interpretEndpoint(denied), summarizeEndpoint(denied)],
  fields: [{ name: "current", type: "json" }],
};
