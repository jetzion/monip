"use client";

import { Button } from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useLookup } from "./TrainingPlannerLookup";
import { errorOf, post, PRICE_NEW_PLAN } from "./TrainingPlannerSettings";

/** Requests in one go, two trips each: every trip may use up to 100 Firecrawl credits. */
const MAX_REQUESTS = 2;
const TRIPS_PER_REQUEST = 2;

/**
 * Looks up average travel prices online for the plan's trips without one: by
 * itself right after a plan is made, else with the button. The plan can be used
 * meanwhile; costs fill in as prices are found.
 */
export function TrainingPlannerPrices({ routes }: { routes: string[] }) {
  const router = useRouter();
  const lookup = useLookup();
  const trips = routes.length;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const lookUp = async () => {
    setBusy(true);
    setError("");
    lookup.setRoutes(routes.slice(0, MAX_REQUESTS * TRIPS_PER_REQUEST));
    for (let request = 0; request < MAX_REQUESTS; request += 1) {
      const response = await post("prices", {});
      if (!response?.ok) {
        setError(response ? await errorOf(response, "Prices could not be looked up online. Try again later.") : "The server could not be reached. Try again.");
        break;
      }
      router.refresh();
      if (((await response.json()) as { remaining: number }).remaining === 0) break;
    }
    lookup.setRoutes([]);
    // The AI summary mentions costs.
    await post("summarize", {});
    setBusy(false);
    router.refresh();
  };

  const start = useRef(lookUp);
  useEffect(() => {
    if (!sessionStorage.getItem(PRICE_NEW_PLAN)) return;
    sessionStorage.removeItem(PRICE_NEW_PLAN);
    if (trips > 0) void start.current();
  }, [trips]);

  if (!busy && !error && trips === 0) return null;
  return (
    <div className="training-planner__prices">
      {busy ? (
        <p role="status">Looking up average travel prices online. This takes a few minutes; you can keep working on the plan.</p>
      ) : (
        <>
          <p>
            {trips} {trips === 1 ? "trip has" : "trips have"} no complete price found online yet.
          </p>
          <Button type="button" buttonStyle="secondary" size="small" margin={false} onClick={lookUp}>
            Look up travel prices
          </Button>
        </>
      )}
      {error && (
        <p className="training-planner__failed" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
