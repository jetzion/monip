import { describe, expect, it, vi } from "vitest";

import { lookUpTrip, tripPrompt, type TripPrices, tripsToPrice } from "./prices";
import { repriced } from "./slots";
import type { Plan, Proposal } from "./types";
import type { TrainingType } from "../schedule";

const NOW = Date.parse("2026-12-24T12:00:00Z");
const DOVER = new Map<number, string | null>([[1, "Dover, England"], [2, "Miami, Florida"], [3, null]]);
const slot = (startPort: string, { trainerId = 1, type = "departureDay" as TrainingType, endPort = startPort } = {}) =>
  ({
    trainerId,
    type,
    sailing: { startPort, endPort },
    startsAt: "2027-01-23T07:00:00.000Z",
    endsAt: "2027-01-23T17:00:00.000Z",
    timeZone: "Europe/Madrid",
    trips: type === "online" ? 0 : 1,
    nights: type === "departureDay" ? 1 : 0,
    cost: null,
  }) as unknown as Proposal;
const price = (usd: number) => ({ usd, sourceUrl: "https://www.kayak.com/x", note: "" });
const KEY = "Dover, England > Barcelona, Spain > Barcelona, Spain";
const priced = (foundAt: string): TripPrices => ({ [KEY]: { travel: price(180), hotel: price(140), foundAt } });

describe("tripsToPrice", () => {
  it("asks once per route, most used first, and only for trips", () => {
    const trips = tripsToPrice(
      [
        slot("Lisbon, Portugal"),
        slot("Barcelona, Spain"),
        slot("Barcelona, Spain"),
        slot("Barcelona, Spain", { type: "online" }),
        slot("Miami, Florida", { trainerId: 2 }),
        slot("Barcelona, Spain", { trainerId: 3 }),
      ],
      DOVER,
      {},
      NOW,
    );
    expect(trips.map((trip) => trip.start)).toEqual(["Barcelona, Spain", "Lisbon, Portugal"]);
  });

  it("reuses a price for 30 days, and puts routes already tried last", () => {
    const slots = [slot("Barcelona, Spain")];
    expect(tripsToPrice(slots, DOVER, priced("2026-12-01T00:00:00Z"), NOW)).toEqual([]);
    expect(tripsToPrice(slots, DOVER, priced("2026-11-01T00:00:00Z"), NOW)).toHaveLength(1);
    const tried = { [KEY]: { travel: null, hotel: null, foundAt: "2026-12-24T00:00:00Z" } };
    const trips = tripsToPrice([...slots, ...slots, slot("Lisbon, Portugal")], DOVER, tried, NOW);
    expect(trips.map((trip) => [trip.start, trip.tried])).toEqual([["Lisbon, Portugal", false], ["Barcelona, Spain", true]]);
  });
});

describe("tripPrompt", () => {
  const promptFor = (item: Proposal) => tripPrompt(tripsToPrice([item], DOVER, {}, NOW)[0]);

  it("asks for an average air fare and hotel, with places and dates only", () => {
    const prompt = promptFor(slot("Barcelona, Spain"));
    expect(prompt).toContain("average total economy air fare");
    expect(prompt).toContain("round trip from Dover, England to Barcelona, Spain, leaving 2027-01-22 and returning 2027-01-23");
    expect(prompt).toContain("hotel near the Barcelona, Spain cruise port");
    expect(prompt).toContain("Do not pick the lowest price");
  });

  it("asks for ground travel to a nearby port", () => {
    expect(promptFor(slot("Port Canaveral, Florida", { trainerId: 2 }))).toContain("by train, bus, or rental car");
  });

  it("asks for only the way home when the cruise leaves from home", () => {
    const prompt = promptFor(slot("Miami, Florida", { trainerId: 2, type: "onboarding", endPort: "San Juan, Puerto Rico" }));
    expect(prompt).toContain("one-way trip from San Juan, Puerto Rico to Miami, Florida");
    expect(prompt).not.toContain("answer key hotel");
  });
});

describe("lookUpTrip", () => {
  it("reads the prices found, leaving out those without a source", async () => {
    const json = (body: unknown) => new Response(JSON.stringify(body));
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ id: "job" }))
      .mockResolvedValueOnce(json({ status: "completed", data: { travel: price(180), hotel: { usd: 90, sourceUrl: "", note: "" } } }));
    const [trip] = tripsToPrice([slot("Barcelona, Spain")], DOVER, {}, NOW);
    expect(await lookUpTrip(trip, { apiKey: "fc-test", fetchImpl, pollMs: 1 })).toMatchObject({ travel: price(180), hotel: null });
  });
});

describe("repriced", () => {
  it("works out each cost and the total from the prices found", () => {
    const plan = { proposals: [slot("Barcelona, Spain"), slot("Barcelona, Spain")], summary: { cost: null } } as unknown as Plan;
    const costs = { onlineSession: null, departureDaySession: 200, onboardingDay: null };
    const next = repriced(plan, DOVER, costs, priced("2026-12-24T00:00:00Z"));
    expect(next.proposals.map((proposal) => proposal.cost)).toEqual([520, 520]);
    expect(next.summary.cost).toBe(1040);
    expect(repriced(plan, DOVER, costs, {}).summary.cost).toBeNull();
  });
});
