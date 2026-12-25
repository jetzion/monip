import { DefaultTemplate } from "@payloadcms/next/templates";
import { Gutter } from "@payloadcms/ui";
import Link from "next/link";
import type { AdminViewServerProps } from "payload";

import { TRAINING_ROLES } from "@/access/roles";
import { sessionDays, shiftMonth } from "@/lib/training/calendar";
import { upcomingCruiseCombos } from "@/lib/training/cruise-options";
import { cruiseOptions } from "@/lib/training/planner/cruise-options";
import { monthsFrom, type CalendarMark } from "@/lib/training/planner/mini-calendar";
import { tripKey, tripsToPrice } from "@/lib/training/planner/prices";
import { planRows } from "@/lib/training/planner/rows";
import { loadOwnPlan } from "@/lib/training/planner/stored";
import { changesAllSessions, ownTrainerId } from "@/lib/training/session-rules";
import { NO_RULES } from "@/lib/training/planner/types";
import { describeSession } from "@/lib/training/schedule";
import { addDays } from "@/lib/training/time";
import { trainerOption } from "@/lib/training/trainer-options";

import { TrainingNav } from "./TrainingNav";
import { PlanLine, TrainingPlannerLookup } from "./TrainingPlannerLookup";
import { TrainingPlannerPanel } from "./TrainingPlannerPanel";
import { TrainingPlannerPrices } from "./TrainingPlannerPrices";
import { TrainingPlannerResults } from "./TrainingPlannerResults";
import { TrainingPlannerSettings } from "./TrainingPlannerSettings";

/** A trainer's training days in a month as a bar in their colour against their limit; amber text once the limit is reached. */
function LoadBar({ name, month, days, limit, color }: { name: string; month: string; days: number; limit: number | null; color: string }) {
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
          <span style={{ width: `${Math.min(100, (days / limit) * 100)}%`, background: color }} />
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

const SCHEDULED_COLOR = "var(--theme-elevation-400)";
/** Months shown, starting with the plan's first month: a 92-day plan spans at most four. */
const CALENDAR_MONTHS = 4;

/**
 * Four months from the plan's first day, the plan's last day (the latest of its range and
 * any proposal or move), and the sessions already scheduled in those months (canceled ones
 * left out), for the mini calendars.
 */
async function calendarData(
  req: AdminViewServerProps["initPageResult"]["req"],
  settings: { from: string; to: string },
  rows: NonNullable<ReturnType<typeof planRows>>,
  trainerNames: Map<number, string>,
) {
  const lasts = [...rows.proposals, ...rows.moves].map((row) => row.last);
  const to = lasts.reduce((last, day) => (day > last ? day : last), settings.to);
  const months = monthsFrom(settings.from, CALENDAR_MONTHS);
  const shownTo = addDays(`${shiftMonth(months[months.length - 1], 1)}-01`, -1);
  const sessions = await req.payload.find({
    collection: "training-sessions",
    req,
    user: req.user,
    overrideAccess: false,
    depth: 0,
    pagination: false,
    where: {
      and: [
        { startsAt: { less_than: `${addDays(shownTo, 2)}T00:00:00.000Z` } },
        { endsAt: { greater_than: `${addDays(`${months[0]}-01`, -1)}T00:00:00.000Z` } },
        { canceled: { not_equals: true } },
      ],
    },
    select: { trainer: true, type: true, startsAt: true, endsAt: true, timeZone: true, cruiseCopy: { ship: true } },
  });
  const scheduled: CalendarMark[] = sessions.docs.map((session) => {
    const times = { type: session.type, startsAt: session.startsAt!, endsAt: session.endsAt!, timeZone: session.timeZone ?? "UTC" };
    const trainer = typeof session.trainer === "number" ? (trainerNames.get(session.trainer) ?? "") : (session.trainer?.name ?? "");
    return {
      key: `s${session.id}`,
      ...sessionDays(times),
      color: SCHEDULED_COLOR,
      label: `Scheduled: ${describeSession(times)} · ${trainer} · ${session.cruiseCopy?.ship ?? "Unknown ship"}`,
      kind: "scheduled",
    };
  });
  return { months, from: settings.from, to, scheduled };
}

/**
 * Training planner at /admin/training-planner: settings, the current plan with
 * reasons and totals, and Accept selected. Each person has their own plan; Admins and
 * Supervisors plan for any trainers, a trainer only for themself.
 */
export async function TrainingPlannerView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult;
  const { payload, user } = req;
  const template = { i18n: req.i18n, locale, params, payload, permissions, searchParams, user: user ?? undefined, visibleEntities };
  const admin = payload.config.routes.admin;

  if (user?.collection !== "users" || !TRAINING_ROLES.includes(user.role ?? "")) {
    return (
      <DefaultTemplate {...template}>
        <Gutter>
          <h1>Training planner</h1>
          <p>Only admins, trainers, and supervisors can use the training planner.</p>
        </Gutter>
      </DefaultTemplate>
    );
  }

  // A trainer plans only for themself, so needs their account linked to their record under Trainers.
  const ownTrainer = ownTrainerId(user);
  if (!changesAllSessions(user) && ownTrainer === null) {
    return (
      <DefaultTemplate {...template}>
        <div className="training-schedule training-planner">
          <Gutter>
            <TrainingNav />
            <h1>Training planner</h1>
            <p>
              Your account is not linked to your record under Trainers, so you cannot plan. Ask an admin to set Trainer
              record on your account.
            </p>
          </Gutter>
        </div>
      </DefaultTemplate>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const access = { req, user, overrideAccess: false } as const;
  const [stored, trainers, combos, preferences] = await Promise.all([
    loadOwnPlan(req),
    payload.find({
      collection: "trainers",
      ...access,
      depth: 1,
      limit: 0,
      pagination: false,
      select: { name: true, color: true, homeBase: true },
      populate: { "port-time-zones": { port: true } },
    }),
    upcomingCruiseCombos(payload, today),
    payload.findGlobal({ slug: "training-preferences", ...access }),
  ]);
  const cruises = stored ? await cruiseOptions(req, stored) : {};
  const trainerOptions = trainers.docs.map(trainerOption);
  const plannable = ownTrainer === null ? trainerOptions : trainerOptions.filter((option) => Number(option.value) === ownTrainer);
  const rows = stored ? planRows(stored, new Map(trainers.docs.map((trainer) => [trainer.id, trainer.name ?? ""]))) : null;
  const homeBases = new Map(trainers.docs.map((trainer) => [trainer.id, typeof trainer.homeBase === "object" ? (trainer.homeBase?.port ?? null) : null]));
  const unpriced = stored ? tripsToPrice(stored.plan.proposals, homeBases, stored.prices ?? {}, Date.parse(today)).map((trip) => trip.key) : [];
  const routes = stored?.plan.proposals.map((proposal) => tripKey(proposal, homeBases.get(proposal.trainerId) ?? null)) ?? [];
  const calendar = rows && stored ? await calendarData(req, stored.settings, rows, new Map(trainers.docs.map((t) => [t.id, t.name ?? ""]))) : null;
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
            ownTrainer={ownTrainer === null ? undefined : plannable[0]}
            hasPlan={Boolean(stored)}
            instruction={stored?.instruction ?? ""}
          />

          {rows && (
            <TrainingPlannerLookup key={`plan-${stored!.createdAt}`}>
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
                <TrainingPlannerPanel id="planner-summary" title="Plan summary" className="training-planner__overview">
                  {stored!.aiSummary && (
                    <p className="training-planner__ai-summary">
                      <strong>AI summary:</strong> {stored!.aiSummary}
                    </p>
                  )}
                  <TrainingPlannerPrices key={stored!.createdAt} routes={unpriced} />
                  <ul className="training-planner__summary">
                    {rows.lines.map((line) => (
                      <li key={line}>
                        <PlanLine text={line} />
                      </li>
                    ))}
                  </ul>
                  {rows.load.length > 0 && (
                    <div className="training-planner__load">
                      <h3>Trainer days</h3>
                      <ul>
                        {rows.load.map((entry) => (
                          <LoadBar
                            key={`${entry.name}-${entry.month}`}
                            {...entry}
                            color={trainerOptions.find((option) => option.value === String(entry.trainerId))?.color ?? "var(--training-accent)"}
                          />
                        ))}
                      </ul>
                    </div>
                  )}
                </TrainingPlannerPanel>
                <TrainingPlannerResults
                  key={stored!.createdAt}
                  proposals={rows.proposals}
                  routes={routes}
                  moves={rows.moves}
                  cruises={cruises}
                  trainers={trainerOptions}
                  plannable={plannable}
                  {...calendar!}
                />
                <ShipList title="Ships not planned" items={rows.unscheduled} />
                <ShipList title="Ships skipped for missing data" items={rows.skipped} />
              </section>
            </TrainingPlannerLookup>
          )}
        </Gutter>
      </div>
    </DefaultTemplate>
  );
}
