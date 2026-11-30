import type { CruiseOption } from "./form";
import { TRAINING_TYPES, type TrainingType } from "./schedule";

/**
 * One cruise line, ship, and start port that has upcoming sailings; from the
 * server, also whether one of them has both an arrival and a departure time,
 * and whether one has either (for "Only show cruises with:").
 */
export type CruiseCombo = { cruiseLine: string; ship: string; port: string; withBoth?: boolean; withEither?: boolean };

/** The Cruise line, Ship, and Port dropdowns; "" means not chosen. */
export type CruiseChoice = { cruiseLine: string; ship: string; port: string };

export const noChoice: CruiseChoice = { cruiseLine: "", ship: "", port: "" };

/** Combinations with a preferred ship and a preferred port; an empty list allows every ship or port. */
export function preferredCombos(combos: CruiseCombo[], preferred: { ships: string[]; ports: string[] }): CruiseCombo[] {
  return combos.filter(
    (combo) =>
      (preferred.ships.length === 0 || preferred.ships.includes(combo.ship)) &&
      (preferred.ports.length === 0 || preferred.ports.includes(combo.port)),
  );
}

const FIELDS = ["cruiseLine", "ship", "port"] as const satisfies (keyof CruiseChoice)[];

const unique = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b));

/**
 * Options for one dropdown: the values that fit every other choice, so the
 * dropdowns can be filled in any order (for example Port first).
 */
export function optionsFor(combos: CruiseCombo[], choice: CruiseChoice, field: keyof CruiseChoice): string[] {
  const fits = (combo: CruiseCombo) => FIELDS.every((other) => other === field || !choice[other] || combo[other] === choice[other]);
  return unique(combos.filter(fits).map((combo) => combo[field]));
}

/**
 * Applies one dropdown change. Options always fit the other choices, so
 * nothing needs clearing; after a choice, any empty dropdown left with a
 * single option is filled in (a ship sets its cruise line, for example).
 * Clearing a dropdown clears the ones after it in display order (By port,
 * Port clears Cruise line and Ship).
 */
export function changeChoice(
  combos: CruiseCombo[],
  choice: CruiseChoice,
  field: keyof CruiseChoice,
  value: string,
  order: PickOrder,
): CruiseChoice {
  const next = { ...choice, [field]: value };
  if (!value) {
    const fields = pickFields(order);
    for (const later of fields.slice(fields.indexOf(field))) next[later] = "";
    return next;
  }
  let filled = true;
  while (filled) {
    filled = false;
    for (const other of FIELDS) {
      const options = next[other] ? [] : optionsFor(combos, next, other);
      if (options.length === 1) {
        next[other] = options[0];
        filled = true;
      }
    }
  }
  return next;
}

const SAILING_FIELDS = ["ship", "cruiseLine", "startDate", "endDate", "startPort", "endPort", "arrival", "departure"];

/** REST URL for a ship's sailings from a port, starting on or after a day. */
export function cruiseDatesUrl(choice: CruiseChoice, fromDay: string): string {
  const params = new URLSearchParams({ limit: "200", depth: "0", sort: "startDate" });
  params.set("where[and][0][ship][equals]", choice.ship);
  params.set("where[and][1][startPort][equals]", choice.port);
  params.set("where[and][2][startDate][greater_than_equal]", `${fromDay}T00:00:00.000Z`);
  for (const field of SAILING_FIELDS) params.set(`select[${field}]`, "true");
  return `/api/cruise-sailings?${params}`;
}

const day = (iso: string, withYear = true) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) }).format(
    new Date(iso),
  );

/** "27 Oct – 1 Nov 2026 · 07:30–17:00": the start's year only when it differs; times only when both are known. */
export function cruiseDatesLabel(cruise: CruiseOption): string {
  const { startDate, endDate } = cruise;
  const dates = endDate ? `${day(startDate, startDate.slice(0, 4) !== endDate.slice(0, 4))} – ${day(endDate)}` : day(startDate);
  return cruise.arrival && cruise.departure ? `${dates} · ${cruise.arrival}–${cruise.departure}` : dates;
}

/** How the Schedule training form starts the cruise choice. */
export type PickOrder = "ship" | "port" | "date";

export const PICK_ORDERS: { value: PickOrder; label: string }[] = [
  { value: "ship", label: "By Cruise/Ship" },
  { value: "port", label: "By port" },
  { value: "date", label: "By date" },
];

/** Training types each order allows: By date schedules only Online and Departure day training. */
export const typesFor = (order: PickOrder): TrainingType[] =>
  order === "date" ? ["online", "departureDay"] : TRAINING_TYPES.map((type) => type.value);

/** REST URL for the sailings starting on one day (YYYY-MM-DD). */
export function sailingsOnDayUrl(day: string): string {
  const next = new Date(`${day}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const params = new URLSearchParams({ limit: "500", depth: "0", sort: "ship" });
  params.set("where[and][0][startDate][greater_than_equal]", `${day}T00:00:00.000Z`);
  params.set("where[and][1][startDate][less_than]", next.toISOString());
  for (const field of SAILING_FIELDS) params.set(`select[${field}]`, "true");
  return `/api/cruise-sailings?${params}`;
}

/** Sailings of the allowed combinations (preferred ships and ports), with their combination. */
export function daySailingCombos(sailings: CruiseOption[], allowed: CruiseCombo[]): { sailing: CruiseOption; combo: CruiseCombo }[] {
  return sailings
    .map((sailing) => ({ sailing, combo: { cruiseLine: sailing.cruiseLine, ship: sailing.ship, port: sailing.startPort ?? "" } }))
    .filter(({ combo }) => allowed.some((other) => FIELDS.every((field) => other[field] === combo[field])));
}

/** The cruise dropdowns in display order: Cruise line, Ship, Port; or Port first. */
export const pickFields = (order: PickOrder): (keyof CruiseChoice)[] =>
  order === "port" ? ["port", "cruiseLine", "ship"] : ["cruiseLine", "ship", "port"];
