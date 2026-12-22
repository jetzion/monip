import { APIError, type Access, type CollectionBeforeValidateHook } from "payload";

import { isAdminUser, isTrainingUser } from "../../access/roles";
import { readTravel } from "./travel";

/** Session fields set by whoever schedules or edits it. */
const EDITABLE = ["cruise", "trainer", "type", "date", "startTime", "timeZone", "durationHours", "endDate", "fixed", "travel"] as const;

type Doc = Record<string, unknown>;

const idOf = (value: unknown) =>
  value && typeof value === "object" && "id" in value ? (value as { id: unknown }).id : value;
const normal = (field: string, value: unknown) =>
  field === "travel" ? JSON.stringify(readTravel(value)) : (idOf(value) ?? null);

/** Editable fields the update changes; fields missing from the update are unchanged. */
export function changedFields(data: Doc, original: Doc): string[] {
  return EDITABLE.filter((field) => field in data && normal(field, data[field]) !== normal(field, original[field]));
}

/** True once the session's start time has passed. */
export const hasStarted = (original: Doc, now: Date) =>
  typeof original.startsAt === "string" && Date.parse(original.startsAt) <= now.getTime();

/** True when the update only cancels the session (nothing to recalculate or check). */
export const isCancelOnly = (data: Doc, original: Doc | undefined) =>
  Boolean(original) && data.canceled === true && original!.canceled !== true && changedFields(data, original!).length === 0;

type SignedIn = { role?: string | null; trainer?: unknown } | null | undefined;

/** A trainer user's own Trainers record (Users "Trainer record"), or null for other roles and unlinked trainers. */
export const ownTrainerId = (user: SignedIn): number | null =>
  user?.role === "trainer" ? ((idOf(user.trainer) as number | null | undefined) ?? null) : null;

/** Admins and Supervisors change every trainer's sessions; trainers only their own. */
export const changesAllSessions = (user: SignedIn) => user?.role === "admin" || user?.role === "supervisor";

/** True when the user may change sessions of this trainer (any session for Admins and Supervisors). */
export const canChangeTrainer = (user: SignedIn, trainer: unknown) =>
  changesAllSessions(user) || (ownTrainerId(user) !== null && idOf(trainer) === ownTrainerId(user));

/** Trainers need their account linked to their Trainers record to schedule. */
export const canScheduleSession: Access = ({ req }) =>
  isTrainingUser(req) && (changesAllSessions(req.user) || ownTrainerId(req.user) !== null);

/** Admins and Supervisors change any session; trainers only their own trainer's sessions. */
export const canUpdateSession: Access = ({ req }) => {
  if (!isTrainingUser(req)) return false;
  if (changesAllSessions(req.user)) return true;
  const own = ownTrainerId(req.user);
  return own === null ? false : { trainer: { equals: own } };
};

/** Admins delete any session; Supervisors only sessions that have not started; trainers only their own that have not started. */
export const canDeleteSession: Access = ({ req }) => {
  if (isAdminUser(req)) return true;
  if (!isTrainingUser(req)) return false;
  const upcoming = { startsAt: { greater_than: new Date().toISOString() } };
  if (changesAllSessions(req.user)) return upcoming;
  const own = ownTrainerId(req.user);
  return own === null ? false : { and: [upcoming, { trainer: { equals: own } }] };
};

/** Trainers schedule, and move sessions to, only their own trainer. */
export const guardOwnSession: CollectionBeforeValidateHook = ({ data, originalDoc, req }) => {
  if (!data || changesAllSessions(req.user)) return data;
  const trainer = "trainer" in data ? data.trainer : originalDoc?.trainer;
  if (canChangeTrainer(req.user, trainer)) return data;
  const refusal = new APIError("Trainers can only schedule and change their own sessions.", 403, undefined, true);
  refusal.name = "APIError";
  throw refusal;
};

/** Trainers cannot change a session once it has started; they can still cancel or restore it. */
export const guardStartedSession: CollectionBeforeValidateHook = ({ data, originalDoc, req }) => {
  if (!data || !originalDoc || isAdminUser(req) || !hasStarted(originalDoc, new Date())) return data;
  const togglesCancel = "canceled" in data && Boolean(data.canceled) !== Boolean(originalDoc.canceled);
  if (togglesCancel && changedFields(data, originalDoc).length === 0) return data;
  const refusal = new APIError("This session has started. You can only cancel it or restore it.", 403, undefined, true);
  refusal.name = "APIError";
  throw refusal;
};

/**
 * A trainer cannot schedule a training type on a cruise that another trainer already has
 * (not canceled); Admins and Supervisors are warned in the form instead.
 */
export const guardTakenCruise: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
  if (!data || changesAllSessions(req.user)) return data;
  const cruise = idOf("cruise" in data ? data.cruise : originalDoc?.cruise);
  const type = "type" in data ? data.type : originalDoc?.type;
  const canceled = "canceled" in data ? data.canceled : originalDoc?.canceled;
  if (!cruise || !type || canceled) return data;
  const taken = await req.payload.find({
    collection: "training-sessions",
    where: {
      cruise: { equals: cruise },
      type: { equals: type },
      trainer: { not_equals: ownTrainerId(req.user) },
      canceled: { not_equals: true },
      ...(originalDoc?.id ? { id: { not_equals: originalDoc.id } } : {}),
    },
    limit: 1,
    depth: 0,
    req,
  });
  if (!taken.docs.length) return data;
  const refusal = new APIError(`Another trainer already has this training on this cruise: ${taken.docs[0].title ?? "a session"}.`, 403, undefined, true);
  refusal.name = "APIError";
  throw refusal;
};
