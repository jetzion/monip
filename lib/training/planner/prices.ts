import { type FoundPrice, PRICE_ADVICE, PRICE_SCHEMA, readPrice, runAgent, type AgentOptions } from "../firecrawl";
import { routeBetween } from "../port-locations";
import { needsTravel, trainingDays, travelDefaults } from "../travel";
import type { Slot } from "./types";

/** Average prices for a route, found online; null when none was found. */
export type TripPrice = { travel: FoundPrice | null; hotel: FoundPrice | null; foundAt: string };
/** By route (see tripKey). */
export type TripPrices = Record<string, TripPrice>;

/** A trainer's trip: from home to the start port, and home from the end port. */
export type Trip = { key: string; from: string; start: string; end: string; air: boolean | null; departureDate: string; returnDate: string };

const MAX_AGE_MS = 30 * 86_400_000;

type TripSlot = Pick<Slot, "type" | "sailing">;

const endOf = ({ type, sailing }: TripSlot) => (type === "onboarding" ? (sailing.endPort ?? sailing.startPort) : sailing.startPort);

/** The route a slot's prices are kept under, or null without travel, a home base, or a port. */
export function tripKey(slot: TripSlot, homeBase: string | null): string | null {
  const start = slot.sailing.startPort;
  const end = endOf(slot);
  if (!homeBase || !start || !end || !needsTravel(slot.type, homeBase, start, end)) return null;
  return [homeBase, start, end].join(" > ");
}

function tripOf(slot: Slot, homeBase: string | null): Trip | null {
  const key = tripKey(slot, homeBase);
  if (!key || !homeBase) return null;
  const start = slot.sailing.startPort!;
  const end = endOf(slot)!;
  const routes = [start, end].filter((port) => port !== homeBase).map((port) => routeBetween(homeBase, port));
  const air = routes.some((route) => route?.air) ? true : routes.includes(null) ? null : false;
  const { departureDate, returnDate } = travelDefaults(slot.type, trainingDays(slot), homeBase);
  return { key, from: homeBase, start, end, air, departureDate, returnDate };
}

/**
 * The slots' routes that still need a price (none yet, not all found, or older
 * than 30 days): never tried first, then those most sessions use.
 */
export function tripsToPrice(slots: Slot[], homeBases: Map<number, string | null>, prices: TripPrices, now: number): (Trip & { tried: boolean })[] {
  const trips = new Map<string, Trip & { tried: boolean; count: number }>();
  for (const slot of slots) {
    const trip = tripOf(slot, homeBases.get(slot.trainerId) ?? null);
    if (!trip) continue;
    const price = prices[trip.key];
    const fresh = price && now - Date.parse(price.foundAt) < MAX_AGE_MS;
    if (fresh && price.travel && (price.hotel || !slot.nights)) continue;
    const seen = trips.get(trip.key);
    trips.set(trip.key, { ...(seen ?? trip), tried: Boolean(fresh), count: (seen?.count ?? 0) + 1 });
  }
  return [...trips.values()].sort((a, b) => Number(a.tried) - Number(b.tried) || b.count - a.count);
}

/** What to ask for: cities, ports, and dates only (no names). */
export function tripPrompt(trip: Trip): string {
  const { from, start, end } = trip;
  const route =
    start === end
      ? `a round trip from ${from} to ${start}, leaving ${trip.departureDate} and returning ${trip.returnDate}`
      : start === from
        ? `a one-way trip from ${end} to ${from} on ${trip.returnDate}`
        : end === from
          ? `a one-way trip from ${from} to ${start} on ${trip.departureDate}`
          : `both of these trips together: ${from} to ${start} on ${trip.departureDate}, and ${end} back to ${from} on ${trip.returnDate}`;
  const fare =
    trip.air === false
      ? "the average total cost, by train, bus, or rental car (whichever is usual), of"
      : `the average total ${trip.air ? "economy air fare" : "fare (by air, or by train or car where that is usual)"}, using the main airports that serve each place, of`;
  const asks = [`${fare} ${route} (answer key travel);`];
  if (start !== from) asks.push(`the average nightly rate of a mid-range hotel near the ${start} cruise port around ${trip.departureDate} (answer key hotel);`);
  return ["Estimate realistic travel costs in US dollars for one business traveller. Find:", ...asks.map((ask, index) => `${index + 1}. ${ask}`), PRICE_ADVICE].join("\n");
}

/** Looks one trip's average prices up online. Takes a minute or two. */
export async function lookUpTrip(trip: Trip, options: AgentOptions): Promise<TripPrice> {
  const keys = trip.start === trip.from ? ["travel"] : ["travel", "hotel"];
  const schema = { type: "object", properties: Object.fromEntries(keys.map((key) => [key, PRICE_SCHEMA])) };
  const answer = (await runAgent(tripPrompt(trip), schema, options)) as Record<string, unknown> | null | undefined;
  return { travel: readPrice(answer?.travel), hotel: readPrice(answer?.hotel), foundAt: new Date().toISOString() };
}
