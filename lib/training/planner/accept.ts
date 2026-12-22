import type { PayloadRequest } from "payload";

import type { ItemStatus, StoredPlan } from "./stored";
import type { Proposal } from "./types";

export type Selection = { proposals: number[]; moves: number[] };

const message = (error: unknown) => (error instanceof Error && error.message ? error.message : "Could not be saved.");
const indexes = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is number => Number.isInteger(item)) : []);

export const readSelection = (body: unknown): Selection => {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  return { proposals: indexes(input.proposals), moves: indexes(input.moves) };
};

/**
 * Another trainer's session on the proposal's ship in the plan's date range, scheduled
 * since the plan was made (the planner skips ships that already have one), or undefined.
 */
async function takenByOther(req: PayloadRequest, stored: StoredPlan, proposal: Proposal) {
  const found = await req.payload.find({
    collection: "training-sessions",
    where: {
      "cruiseCopy.ship": { equals: proposal.sailing.ship },
      trainer: { not_equals: proposal.trainerId },
      canceled: { not_equals: true },
      startsAt: { less_than: `${stored.settings.to}T23:59:59.999Z` },
      endsAt: { greater_than: `${stored.settings.from}T00:00:00.000Z` },
    },
    limit: 1,
    depth: 0,
    req,
    user: req.user,
    overrideAccess: false,
  });
  return found.docs[0];
}

/**
 * Applies the chosen moves, then creates the chosen sessions, each through the
 * normal session save (times recalculated, conflicts checked). Moves go first
 * because they free the time a proposal may need. Already accepted items are
 * skipped. Returns the plan with each item's outcome.
 */
export async function acceptItems(req: PayloadRequest, stored: StoredPlan, selection: Selection): Promise<StoredPlan> {
  const access = { req, user: req.user, overrideAccess: false, depth: 0 } as const;
  const moveStatus = { ...stored.moveStatus };
  const proposalStatus = { ...stored.proposalStatus };

  for (const index of selection.moves) {
    const move = stored.plan.moves[index];
    if (!move || moveStatus[index]?.status === "accepted") continue;
    try {
      // endDate null: onboarding ends with its new cruise, not the old one.
      await req.payload.update({ collection: "training-sessions", id: move.session.id, data: { ...move.to.fields, endDate: null }, ...access });
      moveStatus[index] = { status: "accepted" };
    } catch (error) {
      moveStatus[index] = { status: "failed", message: message(error) } satisfies ItemStatus;
    }
  }

  for (const index of selection.proposals) {
    const proposal = stored.plan.proposals[index];
    if (!proposal || proposalStatus[index]?.status === "accepted") continue;
    const taken = await takenByOther(req, stored, proposal);
    if (taken) {
      proposalStatus[index] = {
        status: "failed",
        message: `Another trainer was scheduled on ${proposal.sailing.ship} in this date range since the plan was made (${taken.title ?? "a session"}). Recommend a new plan.`,
      };
      continue;
    }
    try {
      await req.payload.create({ collection: "training-sessions", data: proposal.fields, ...access });
      proposalStatus[index] = { status: "accepted" };
    } catch (error) {
      proposalStatus[index] = { status: "failed", message: message(error) };
    }
  }

  return { ...stored, moveStatus, proposalStatus };
}
