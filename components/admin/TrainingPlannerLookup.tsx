"use client";

import { createContext, type ReactNode, useContext, useState } from "react";

export const LOOKING_UP = "Looking up…";

/** The routes whose travel prices are being looked up now (see tripKey). */
const Lookup = createContext<{ routes: string[]; setRoutes: (routes: string[]) => void }>({ routes: [], setRoutes: () => {} });

export const useLookup = () => useContext(Lookup);

/** Shares which routes are being looked up between the plan's summary and its table. */
export function TrainingPlannerLookup({ children }: { children: ReactNode }) {
  const [routes, setRoutes] = useState<string[]>([]);
  return <Lookup.Provider value={{ routes, setRoutes }}>{children}</Lookup.Provider>;
}

/** A summary line; an unknown total says prices are being looked up while they are. */
export function PlanLine({ text }: { text: string }) {
  const { routes } = useLookup();
  return routes.length > 0 && text.startsWith("Estimated cost: unknown") ? "Estimated cost: looking up travel prices…" : text;
}
