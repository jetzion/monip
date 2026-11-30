import type { Payload, TypedUser } from "payload";

/**
 * Schedule training's "Only show cruises with:" choice: sailings with both an
 * arrival and a departure time (the default), with either one, or all sailings.
 * Saved per user as an admin preference.
 */
export type TimesFilter = "both" | "either" | "all";

export const TIMES_FILTER_KEY = "training-schedule-times-filter";
export const DEFAULT_TIMES_FILTER: TimesFilter = "both";

export const TIMES_FILTERS: { value: TimesFilter; label: string }[] = [
  { value: "both", label: "Arrival and Departure" },
  { value: "either", label: "Either Arrival or Departure" },
  { value: "all", label: "All" },
];

/** A saved preference value as a filter; anything else is the default. */
export const toTimesFilter = (value: unknown): TimesFilter =>
  TIMES_FILTERS.some((option) => option.value === value) ? (value as TimesFilter) : DEFAULT_TIMES_FILTER;

/** Whether a sailing's arrival and departure times pass the filter (an empty time counts as missing). */
export function matchesTimes(sailing: { arrival?: string | null; departure?: string | null }, filter: TimesFilter): boolean {
  if (filter === "both") return Boolean(sailing.arrival && sailing.departure);
  if (filter === "either") return Boolean(sailing.arrival || sailing.departure);
  return true;
}

/** Whether a cruise line, ship, and port has an upcoming sailing that passes the filter. */
export function comboMatchesTimes(combo: { withBoth?: boolean; withEither?: boolean }, filter: TimesFilter): boolean {
  if (filter === "both") return Boolean(combo.withBoth);
  if (filter === "either") return Boolean(combo.withEither);
  return true;
}

/** Reads the signed-in user's saved choice. */
export async function timesFilterOf(payload: Payload, user: TypedUser | null): Promise<TimesFilter> {
  if (!user) return DEFAULT_TIMES_FILTER;
  const { docs } = await payload.find({
    collection: "payload-preferences",
    depth: 0,
    limit: 1,
    pagination: false,
    where: {
      key: { equals: TIMES_FILTER_KEY },
      "user.relationTo": { equals: user.collection },
      "user.value": { equals: user.id },
    },
  });
  return toTimesFilter(docs[0]?.value);
}
