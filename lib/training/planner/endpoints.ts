import type { Endpoint, PayloadRequest } from "payload";

import { isTrainingUser } from "../../../access/roles";
import { changesAllSessions, ownTrainerId } from "../session-rules";

import { acceptItems, readSelection } from "./accept";
import { applyEdit, checkEdit, type Change } from "./edit";
import { loadPlanInput } from "./load";
import { buildPlan } from "./plan";
import { costText, travelText, whenText } from "./rows";
import { readPlanSettings } from "./settings";
import { loadOwnPlan, saveOwnPlan, type StoredPlan } from "./stored";

const fail = (status: number, error: string) => Response.json({ error }, { status });

const UNLINKED = "Your account is not linked to your record under Trainers, so you cannot plan. Ask an admin to set Trainer record on your account.";

/** Refuses people who may not plan: not signed in, not a training role, or a trainer without a linked Trainers record. */
export const denied = (req: PayloadRequest) =>
  !req.user
    ? fail(401, "Log in to use the training planner.")
    : !isTrainingUser(req)
      ? fail(403, "Only admins, trainers, and supervisors can use the training planner.")
      : !changesAllSessions(req.user) && ownTrainerId(req.user) === null
        ? fail(403, UNLINKED)
        : null;

/** The trainers a plan may cover: a trainer plans only for themself; Admins and Supervisors choose (empty: all). */
const plannableTrainers = (req: PayloadRequest, chosen: number[]) => (changesAllSessions(req.user) ? chosen : [ownTrainerId(req.user)!]);

/** The instruction, what the AI applied, and what it could not, sent with a plan made from an instruction. */
function readAiNote(body: unknown): Pick<StoredPlan, "instruction" | "understood" | "notApplied"> {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 1000) : undefined);
  const notApplied = Array.isArray(input.notApplied) ? input.notApplied.map(text).filter((item): item is string => Boolean(item)).slice(0, 20) : undefined;
  return { instruction: text(input.instruction), understood: text(input.understood), notApplied };
}


/** POST /api/globals/training-plan/recommend: builds a plan and replaces the caller's own stored plan. */
export const recommendEndpoint: Endpoint = {
  path: "/recommend",
  method: "post",
  handler: async (req) => {
    const refused = denied(req);
    if (refused) return refused;
    const body = await req.json?.();
    const read = readPlanSettings(body, new Date());
    if ("error" in read) return fail(400, read.error);
    const preferences = await req.payload.findGlobal({ slug: "training-preferences", req, user: req.user, overrideAccess: false });
    const settings = { ...read.settings, trainers: plannableTrainers(req, read.settings.trainers), preferredPorts: preferences.ports ?? [] };
    const plan = buildPlan(await loadPlanInput(req, settings));
    const ai = readAiNote(body);
    const current: StoredPlan = {
      ...ai,
      settings,
      createdAt: new Date().toISOString(),
      createdBy: req.user!.email ?? "",
      plan,
      proposalStatus: {},
      moveStatus: {},
    };
    await saveOwnPlan(req, current);
    return Response.json({ proposals: plan.proposals.length, moves: plan.moves.length });
  },
};

/** POST /api/globals/training-plan/accept { proposals: number[], moves: number[] }: from the caller's own plan. */
export const acceptEndpoint: Endpoint = {
  path: "/accept",
  method: "post",
  handler: async (req) => {
    const refused = denied(req);
    if (refused) return refused;
    const current = await loadOwnPlan(req);
    if (!current) return fail(400, "There is no plan to accept. Recommend one first.");
    const selection = readSelection(await req.json?.());
    if (selection.proposals.length + selection.moves.length === 0) return fail(400, "Tick at least one session or move.");
    const updated = await acceptItems(req, current, selection);
    await saveOwnPlan(req, updated);
    const failed = [...Object.values(updated.proposalStatus), ...Object.values(updated.moveStatus)].filter((item) => item.status === "failed");
    return Response.json({ failed: failed.length });
  },
};

const TYPES = new Set(["online", "departureDay", "onboarding"]);

/** The edit request, or null when it is malformed. */
function readChange(body: unknown): { index: number; change: Change; save: boolean } | null {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const { index, cruise, trainer, type, startTime, save } = input;
  if (!Number.isInteger(index) || !Number.isInteger(cruise) || !Number.isInteger(trainer) || !TYPES.has(type as string)) return null;
  return {
    index: index as number,
    change: { cruise: cruise as number, trainer: trainer as number, type: type as Change["type"], startTime: typeof startTime === "string" ? startTime : null },
    save: save === true,
  };
}

/**
 * POST /api/globals/training-plan/edit { index, cruise, trainer, type, startTime?, save }:
 * checks a change to a proposed session and returns a preview with warnings;
 * with save, also stores it (admins and trainers only).
 */
export const editEndpoint: Endpoint = {
  path: "/edit",
  method: "post",
  handler: async (req) => {
    const refused = denied(req);
    if (refused) return refused;
    const current = await loadOwnPlan(req);
    if (!current) return fail(400, "There is no plan to edit. Recommend one first.");
    const request = readChange(await req.json?.());
    if (!request) return fail(400, "Choose a cruise, trainer, and training type.");
    if (!changesAllSessions(req.user) && request.change.trainer !== ownTrainerId(req.user)) return fail(403, "You can plan only your own sessions.");
    if (current.proposalStatus[request.index]?.status === "accepted") {
      return fail(400, "This session was already accepted. Change it in the Training Schedule.");
    }
    const input = await loadPlanInput(req, { ...current.settings, now: new Date().toISOString() });
    const result = checkEdit(input, current, request.index, request.change);
    if ("error" in result) return fail(400, result.error);
    if (request.save) await saveOwnPlan(req, applyEdit(input, current, request.index, result.slot));
    return Response.json({ when: whenText(result.slot), travel: travelText(result.slot), cost: costText(result.slot), warnings: result.warnings });
  },
};

/** POST /api/globals/training-plan/clear: removes the caller's own plan; accepted sessions stay in the schedule. */
export const clearEndpoint: Endpoint = {
  path: "/clear",
  method: "post",
  handler: async (req) => {
    const refused = denied(req);
    if (refused) return refused;
    await saveOwnPlan(req, null);
    return Response.json({ cleared: true });
  },
};
