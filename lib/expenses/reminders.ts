import type { Payload } from "payload";

import { siteUrl } from "../site";
import { addDays } from "../training/time";
import { readTravel } from "../training/travel";
import { reminderEmail } from "./emails";
import { idOf } from "./hooks";
import { emailStaff } from "./notify";
import { tripDays } from "./sessions";

/** Days before the policy's deadline: 25 days after the trip when the deadline is 30. */
const DAYS_LEFT = 5;
/** How far a trip's return may be from the training's own end. */
const MARGIN_DAYS = 31;

/** The trips that ended on a day, with who took them. */
async function tripsEnding(payload: Payload, day: string) {
  const { docs } = await payload.find({
    collection: "training-sessions",
    where: {
      and: [
        { canceled: { not_equals: true } },
        { endsAt: { greater_than: `${addDays(day, -MARGIN_DAYS)}T00:00:00.000Z` } },
        { endsAt: { less_than: `${addDays(day, MARGIN_DAYS)}T00:00:00.000Z` } },
      ],
    },
    select: { title: true, trainer: true, travel: true, startsAt: true, endsAt: true, timeZone: true },
    pagination: false,
    depth: 0,
  });
  return docs.map((session) => ({ ...session, days: tripDays(session) })).filter((session) => readTravel(session.travel) && session.days.to === day);
}

/** Whether the person has a report for the session, or for a trip on any of its days. */
async function hasReport(payload: Payload, claimant: number, session: number, { from, to }: { from: string; to: string }) {
  const { totalDocs } = await payload.count({
    collection: "expense-reports",
    where: {
      and: [
        { claimant: { equals: claimant } },
        { status: { not_equals: "rejected" } },
        {
          or: [
            { sessions: { in: [session] } },
            { and: [{ period: { equals: "trip" } }, { tripFrom: { less_than_equal: `${to}T23:59:59.999Z` } }, { tripTo: { greater_than_equal: `${from}T00:00:00.000Z` } }] },
          ],
        },
      ],
    },
  });
  return totalDocs > 0;
}

/**
 * Reminds trainers of trips without a report, once per trip: each day's run looks only at
 * the trips that ended exactly that many days before. Returns how many were reminded.
 */
export async function remindTrainers(payload: Payload, today: string): Promise<number> {
  const { emailTrainers, submitWithin } = await payload.findGlobal({ slug: "expense-policy", depth: 0 });
  if (!emailTrainers || submitWithin <= DAYS_LEFT) return 0;
  let reminded = 0;
  for (const session of await tripsEnding(payload, addDays(today, DAYS_LEFT - submitWithin))) {
    const { docs } = await payload.find({
      collection: "users",
      where: { and: [{ trainer: { equals: idOf(session.trainer) } }, { active: { not_equals: false } }] },
      select: { email: true },
      limit: 1,
      depth: 0,
    });
    const account = docs[0];
    if (!account || (await hasReport(payload, account.id, session.id, session.days))) continue;
    await emailStaff(payload, [account.email], reminderEmail(session.title ?? "Training session", session.days.to, DAYS_LEFT, siteUrl()));
    reminded += 1;
  }
  return reminded;
}
