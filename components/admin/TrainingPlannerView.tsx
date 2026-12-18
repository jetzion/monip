import { DefaultTemplate } from "@payloadcms/next/templates";
import { Gutter } from "@payloadcms/ui";
import Link from "next/link";
import type { AdminViewServerProps } from "payload";

import { upcomingCruiseCombos } from "@/lib/training/cruise-options";
import { cruiseOptions } from "@/lib/training/planner/cruise-options";
import { planRows } from "@/lib/training/planner/rows";
import { readStoredPlan } from "@/lib/training/planner/stored";
import { NO_RULES } from "@/lib/training/planner/types";
import { addDays } from "@/lib/training/time";
import { trainerOption } from "@/lib/training/trainer-options";

import { TrainingNav } from "./TrainingNav";
import { TrainingPlannerResults } from "./TrainingPlannerResults";
import { TrainingPlannerSettings } from "./TrainingPlannerSettings";

/** A trainer's training days in a month as a bar against their limit; amber once the limit is reached. */
function LoadBar({ name, month, days, limit }: { name: string; month: string; days: number; limit: number | null }) {
  const full = limit !== null && days >= limit;
  return (
    <li className={full ? "training-planner__load-row is-full" : "training-planner__load-row"}>
      <span className="training-planner__load-name">
        {name} <span className="training-planner__load-month">{month}</span>
      </span>
      <span className="training-planner__load-days">
        {limit === null ? `${days} ${days === 1 ? "day" : "days"} (no limit)` : `${days} of ${limit} days`}
      </span>
      {limit !== null && (
        <span className="training-planner__load-bar" aria-hidden="true">
          <span style={{ width: `${Math.min(100, (days / limit) * 100)}%` }} />
        </span>
      )}
    </li>
  );
}

function ShipList({ title, items }: { title: string; items: { ship: string; reason: string }[] }) {
  if (items.length === 0) return null;
  return (
    <details className="training-planner__list">
      <summary>
        {title} ({items.length})
      </summary>
      <ul>
        {items.map((item) => (
          <li key={item.ship}>
            <strong>{item.ship}:</strong> {item.reason}
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * Training planner at /admin/training-planner: settings, the current plan with
 * reasons and totals, and Accept selected. Admins and trainers only.
 */
export async function TrainingPlannerView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult;
  const { payload, user } = req;
  const template = { i18n: req.i18n, locale, params, payload, permissions, searchParams, user: user ?? undefined, visibleEntities };
  const admin = payload.config.routes.admin;

  if (user?.collection !== "users" || !["admin", "trainer"].includes(user.role ?? "")) {
    return (
      <DefaultTemplate {...template}>
        <Gutter>
          <h1>Training planner</h1>
          <p>Only admins and trainers can use the training planner.</p>
        </Gutter>
      </DefaultTemplate>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const access = { req, user, overrideAccess: false } as const;
  const [{ current }, trainers, combos, preferences] = await Promise.all([
    payload.findGlobal({ slug: "training-plan", ...access }),
    payload.find({ collection: "trainers", ...access, depth: 0, limit: 0, pagination: false, select: { name: true, color: true } }),
    upcomingCruiseCombos(payload, today),
    payload.findGlobal({ slug: "training-preferences", ...access }),
  ]);
  const stored = readStoredPlan(current);
  const cruises = stored ? await cruiseOptions(req, stored) : {};
  const trainerOptions = trainers.docs.map(trainerOption);
  const rows = stored ? planRows(stored, new Map(trainers.docs.map((trainer) => [trainer.id, trainer.name ?? ""]))) : null;
  const ships = [...new Set(combos.map((combo) => combo.ship))].sort((a, b) => a.localeCompare(b));
  const ports = [...new Set(combos.map((combo) => combo.port))].sort((a, b) => a.localeCompare(b));
  const defaults = {
    from: addDays(today, 1),
    to: addDays(today, 30),
    preset: "balanced" as const,
    ships: [],
    ports: [],
    trainers: [],
    // Preferred ships from Training preferences that have upcoming cruises, alphabetical.
    priorityShips: ships.filter((ship) => preferences.ships?.includes(ship)),
    onlineHours: 2 as const,
    maxOnboardingNights: 7,
    rules: NO_RULES,
  };

  return (
    <DefaultTemplate {...template}>
      <div className="training-schedule training-report training-planner">
        <Gutter>
          <TrainingNav />
          <header className="training-schedule__header">
            <h1>Training planner</h1>
            <p>
              Recommends training for each ship with cruises in a date range, checked against trainers&apos; existing sessions,
              travel, and monthly limits. Nothing changes until you accept it.
            </p>
          </header>

          <p className="training-form__check">
            Preferred ports from <Link href={`${admin}/training-preferences`}>Training preferences</Link>:{" "}
            {preferences.ports?.length ? `${preferences.ports.join(", ")} (their cruises are favoured)` : "none"}.
          </p>

          <TrainingPlannerSettings
            key={stored?.createdAt ?? "new"}
            initial={stored?.settings ?? defaults}
            defaults={defaults}
            ships={ships}
            ports={ports}
            trainers={trainerOptions}
            hasPlan={Boolean(stored)}
            instruction={stored?.instruction ?? ""}
          />

          {rows && (
            <section aria-labelledby="planner-plan-title">
              <h2 id="planner-plan-title">{rows.title}</h2>
              <p className="training-form__check">{rows.made}</p>
              {stored!.instruction && (
                <div className="training-planner__ai">
                  <p>
                    <strong>Instruction:</strong> {stored!.instruction}
                  </p>
                  {stored!.understood && (
                    <p>
                      <strong>The AI applied:</strong> {stored!.understood}
                    </p>
                  )}
                  {stored!.notApplied && stored!.notApplied.length > 0 && (
                    <>
                      <p>
                        <strong>Not applied</strong> (change the settings by hand if needed):
                      </p>
                      <ul>
                        {stored!.notApplied.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}
              {stored!.aiSummary && (
                <div className="training-planner__ai">
                  <p>
                    <strong>AI summary:</strong> {stored!.aiSummary}
                  </p>
                </div>
              )}
              <div className="training-planner__overview">
                <ul className="training-planner__summary">
                  {rows.lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                {rows.load.length > 0 && (
                  <div className="training-planner__load">
                    <h3>Trainer days</h3>
                    <ul>
                      {rows.load.map((entry) => (
                        <LoadBar key={`${entry.name}-${entry.month}`} {...entry} />
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <TrainingPlannerResults
                key={stored!.createdAt}
                proposals={rows.proposals}
                moves={rows.moves}
                cruises={cruises}
                trainers={trainerOptions}
              />
              <ShipList title="Ships not planned" items={rows.unscheduled} />
              <ShipList title="Ships skipped for missing data" items={rows.skipped} />
            </section>
          )}
        </Gutter>
      </div>
    </DefaultTemplate>
  );
}
