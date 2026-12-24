import { usd } from "../estimate";
import { routeBetween } from "../port-locations";
import { isInPerson, needsTravel, trainingDays, travelDefaults } from "../travel";
import type { FoundPrice } from "../firecrawl";
import { type TripPrices, tripKey } from "./prices";
import { costParts, costsFor } from "./slots";
import type { PlanCosts, SessionCosts, Slot } from "./types";

export type TravelDetail = { label: "Travel" | "Hotel" | "Cost" | "Travel price" | "Hotel price"; text: string; url?: string };

const day = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(Date.parse(`${value}T12:00:00Z`));

/** "By air, Dover, England to Barcelona, Spain (about 730 miles)". */
function leg(from: string, to: string) {
  const route = routeBetween(from, to);
  if (!route) return `Air or ground not known, ${from} to ${to}`;
  // To the nearest 10 miles: distances are in a straight line.
  const miles = Math.max(10, Math.round(route.miles / 10) * 10).toLocaleString("en-US");
  return `${route.air ? "By air" : "By ground"}, ${from} to ${to} (about ${miles} miles)`;
}

/** How the trainer gets there and back, with the dates Schedule training suggests. */
function travelLines(slot: Slot, homeBase: string | null): string[] {
  if (!isInPerson(slot.type)) return ["None, online training"];
  const start = slot.sailing.startPort ?? "the start port";
  const end = slot.type === "onboarding" ? (slot.sailing.endPort ?? start) : start;
  if (!needsTravel(slot.type, homeBase, start, end)) return [`None, ${homeBase} is the trainer's home base`];
  const { departureDate, returnDate } = travelDefaults(slot.type, trainingDays(slot), homeBase);
  const dates = `leave ${day(departureDate)}, return ${day(returnDate)}`;
  if (!homeBase) return [`Air or ground not known, the trainer has no home base; ${dates}`];
  if (start === end) return [`${leg(homeBase, start)}; ${dates}`];
  return [
    start === homeBase ? "" : `${leg(homeBase, start)}; leave ${day(departureDate)}`,
    end === homeBase ? "" : `${leg(end, homeBase)}; return ${day(returnDate)}`,
  ].filter(Boolean);
}

/** The total and what it is made of, from Training planning costs (session) and prices found online (travel, hotel). */
function costLine(slot: Slot, costs: PlanCosts) {
  const days = trainingDays(slot);
  const count = (Date.parse(days.last) - Date.parse(days.first)) / 86_400_000 + 1;
  const parts = costParts(slot.type, count, slot.trips, slot.nights, costs);
  const list = parts.map(({ label, amount }) => `${label} ${amount === null ? (label === "session" ? "no rate set" : "no price yet") : usd(amount)}`).join(", ");
  return `${slot.cost === null ? "Unknown" : usd(slot.cost)} (${list})`;
}

const source = (label: "Travel price" | "Hotel price", price: FoundPrice | null | undefined, foundAt: string): TravelDetail[] =>
  price ? [{ label, text: `average found on ${new URL(price.sourceUrl).hostname.replace(/^www\./, "")}, ${day(foundAt.slice(0, 10))}`, url: price.sourceUrl }] : [];

/** What the planner's Edit panel says about a session's travel, hotel, and cost, with the pages prices came from. */
export function travelDetails(slot: Slot, homeBase: string | null, costs: SessionCosts, prices: TripPrices = {}): TravelDetail[] {
  const price = prices[tripKey(slot, homeBase) ?? ""];
  return [
    ...travelLines(slot, homeBase).map((text) => ({ label: "Travel" as const, text })),
    ...(slot.nights ? [{ label: "Hotel" as const, text: `${slot.nights} ${slot.nights === 1 ? "night" : "nights"} in ${slot.sailing.startPort}` }] : []),
    { label: "Cost", text: costLine(slot, costsFor(slot, homeBase, costs, prices)) },
    ...(price ? source("Travel price", price.travel, price.foundAt) : []),
    ...(price && slot.nights ? source("Hotel price", price.hotel, price.foundAt) : []),
  ];
}
