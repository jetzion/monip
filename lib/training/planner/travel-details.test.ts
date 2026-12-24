import { describe, expect, it } from "vitest";

import type { TripPrices } from "./prices";
import { buildSlot } from "./slots";
import { travelDetails } from "./travel-details";
import { NO_RULES, type PlanSailing, type PlanSettings, type Slot } from "./types";
import type { TrainingType } from "../schedule";

const settings: PlanSettings = {
  from: "2027-01-01",
  to: "2027-01-31",
  preset: "balanced",
  ships: [],
  ports: [],
  trainers: [],
  priorityShips: [],
  onlineHours: 2,
  maxOnboardingNights: 7,
  now: "2026-12-01T00:00:00.000Z",
  rules: NO_RULES,
};
const portZones = {
  "Barcelona, Spain": "Europe/Madrid",
  "Lisbon, Portugal": "Europe/Lisbon",
  "Miami, Florida": "America/New_York",
  "Port Canaveral, Florida": "America/New_York",
  "New Port": "Europe/Madrid",
};
const costs = { onlineSession: 100, departureDaySession: 200, onboardingDay: 200 };
const prices: TripPrices = {
  "Dover, England > Barcelona, Spain > Barcelona, Spain": {
    travel: { usd: 180.5, sourceUrl: "https://www.kayak.com/flights", note: "" },
    hotel: { usd: 140, sourceUrl: "https://www.expedia.com/hotels", note: "" },
    foundAt: "2026-12-24T10:00:00.000Z",
  },
};

const details = (type: TrainingType, homeBase: string | null, startPort: string, endPort = startPort, found: TripPrices = prices) => {
  const sailing: PlanSailing = {
    id: 1,
    ship: "Alpha",
    cruiseLine: "Line",
    startDate: "2027-01-23T12:00:00.000Z",
    endDate: "2027-01-30T12:00:00.000Z",
    startPort,
    endPort,
    arrival: "08:00",
    departure: "18:00",
  };
  const trainer = { id: 1, name: "Trainer", homeBase, canJoinCruises: true, maxDaysPerMonth: null };
  const slot = buildSlot(sailing, trainer, type, "09:00", { settings, portZones, costs, prices: found }) as Slot;
  return travelDetails(slot, homeBase, costs, found).map(({ label, text }) => `${label}: ${text}`);
};

describe("travelDetails", () => {
  it("says by air, with the route, dates, hotel, and cost of each part", () => {
    expect(details("departureDay", "Dover, England", "Barcelona, Spain")).toEqual([
      expect.stringMatching(/^Travel: By air, Dover, England to Barcelona, Spain \(about 6\d0 miles\); leave 22 Jan 2027, return 23 Jan 2027$/),
      "Hotel: 1 night in Barcelona, Spain",
      "Cost: $520.50 (session $200.00, travel $180.50, hotel $140.00)",
      "Travel price: average found on kayak.com, 24 Dec 2026",
      "Hotel price: average found on expedia.com, 24 Dec 2026",
    ]);
  });

  it("says by ground for a nearby port", () => {
    expect(details("departureDay", "Miami, Florida", "Port Canaveral, Florida")[0]).toMatch(/^Travel: By ground, Miami, Florida to Port Canaveral, Florida/);
  });

  it("gives each way of an onboarding trip that ends at another port", () => {
    const lines = details("onboarding", "Dover, England", "Barcelona, Spain", "Lisbon, Portugal");
    expect(lines[0]).toMatch(/^Travel: By air, Dover, England to Barcelona, Spain .*; leave 23 Jan 2027$/);
    expect(lines[1]).toMatch(/^Travel: By air, Lisbon, Portugal to Dover, England .*; return 30 Jan 2027$/);
    expect(lines).toHaveLength(3);
  });

  it("needs no travel online or at the home base", () => {
    expect(details("online", "Dover, England", "Barcelona, Spain")).toEqual(["Travel: None, online training", "Cost: $100.00 (session $100.00)"]);
    expect(details("departureDay", "Miami, Florida", "Miami, Florida")[0]).toBe("Travel: None, Miami, Florida is the trainer's home base");
  });

  it("does not guess without a location, a home base, or a price", () => {
    expect(details("departureDay", "Dover, England", "New Port")[0]).toMatch(/^Travel: Air or ground not known, Dover, England to New Port; leave/);
    expect(details("departureDay", null, "Barcelona, Spain")[0]).toMatch(/^Travel: Air or ground not known, the trainer has no home base; leave/);
    expect(details("departureDay", "Dover, England", "Barcelona, Spain", undefined, {}).at(-1)).toBe(
      "Cost: Unknown (session $200.00, travel no price yet, hotel no price yet)",
    );
  });
});
