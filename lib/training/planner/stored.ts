import type { PayloadRequest } from "payload";

import type { TripPrices } from "./prices";
import { NO_RULES, type Plan, type PlanSettings } from "./types";

/** What happened when the admin accepted an item. */
export type ItemStatus = { status: "accepted" | "failed"; message?: string };

/** The current plan, kept until the admin asks for a new one. */
export type StoredPlan = {
  settings: PlanSettings;
  createdAt: string;
  createdBy: string;
  plan: Plan;
  /** By proposal or move index. */
  proposalStatus: Record<number, ItemStatus>;
  moveStatus: Record<number, ItemStatus>;
  /** The admin's instruction to the AI, what it applied, and what it could not. */
  instruction?: string;
  understood?: string;
  notApplied?: string[];
  /** The AI's short summary of this plan. */
  aiSummary?: string;
  /** Travel prices found online, kept for later plans (see saveOwnPlan). */
  prices?: TripPrices;
};

const isStoredPlan = (value: unknown): value is StoredPlan =>
  Boolean(value && typeof value === "object" && "plan" in value && "settings" in value);

/** The stored plan, or null; plans saved before ports, trainers, or rules existed get none. */
export function readStoredPlan(value: unknown): StoredPlan | null {
  if (!isStoredPlan(value)) return null;
  const { settings } = value;
  return { ...value, settings: { ...settings, ports: settings.ports ?? [], trainers: settings.trainers ?? [], rules: settings.rules ?? NO_RULES } };
}

/** The signed-in person's own plan record (Training plans), read under their access rules. */
async function ownRecord(req: PayloadRequest) {
  if (!req.user) return undefined;
  const found = await req.payload.find({
    collection: "training-plans",
    where: { owner: { equals: req.user.id } },
    limit: 1,
    depth: 0,
    req,
    user: req.user,
    overrideAccess: false,
  });
  return found.docs[0];
}

/** The signed-in person's current plan, or null. */
export async function loadOwnPlan(req: PayloadRequest): Promise<StoredPlan | null> {
  return readStoredPlan((await ownRecord(req))?.current);
}

const pricesIn = (value: unknown): TripPrices => (value as { prices?: TripPrices } | null | undefined)?.prices ?? {};

/** Travel prices the signed-in person's plans have found online so far. */
export const loadOwnPrices = async (req: PayloadRequest): Promise<TripPrices> => pricesIn((await ownRecord(req))?.current);

/**
 * Saves (or, with null, clears) the signed-in person's current plan; other people's
 * plans are untouched. Prices found online stay, even without a plan: each lookup costs credits.
 */
export async function saveOwnPlan(req: PayloadRequest, plan: StoredPlan | null, found: TripPrices = {}): Promise<void> {
  const access = { req, user: req.user, overrideAccess: false, depth: 0 } as const;
  const record = await ownRecord(req);
  const prices = { ...pricesIn(record?.current), ...found };
  const current = plan ? { ...plan, prices } : Object.keys(prices).length ? { prices } : null;
  if (record) await req.payload.update({ collection: "training-plans", id: record.id, data: { current }, ...access });
  else if (current && req.user) await req.payload.create({ collection: "training-plans", data: { owner: req.user.id, current }, ...access });
}
