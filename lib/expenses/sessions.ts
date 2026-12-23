import type { Payload } from "payload";

import type { TrainingSession, User } from "../../payload-types";
import { localDay } from "../training/calendar";
import { ownTrainerId } from "../training/session-rules";
import { dayLabel, dayValue } from "./view";

export type SessionOption = { id: number; label: string; title: string; from: string; to: string };

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

/** The days of a session's trip: its travel dates, or the training's own days. */
export function tripDays({ travel, startsAt, endsAt, timeZone }: Pick<TrainingSession, "travel" | "startsAt" | "endsAt" | "timeZone">) {
  const day = (iso: string | null | undefined) => (iso ? localDay(iso, timeZone ?? "UTC") : "");
  return { from: dayValue(travel?.departureDate) || day(startsAt), to: dayValue(travel?.returnDate) || day(endsAt) };
}

/** The claimant's own training of the past year and to come, newest first, plus sessions already on the report. */
export async function claimantSessions(payload: Payload, claimant: User, chosen: number[], now: Date): Promise<SessionOption[]> {
  const trainer = ownTrainerId(claimant);
  if (trainer === null) return [];
  const { docs } = await payload.find({
    collection: "training-sessions",
    where: {
      and: [
        { trainer: { equals: trainer } },
        {
          or: [
            { id: { in: chosen } },
            { and: [{ canceled: { not_equals: true } }, { startsAt: { greater_than: new Date(now.getTime() - YEAR_MS).toISOString() } }] },
          ],
        },
      ],
    },
    select: { title: true, travel: true, startsAt: true, endsAt: true, timeZone: true },
    sort: "-startsAt",
    pagination: false,
    depth: 0,
  });
  return docs.map((session) => {
    const days = tripDays(session);
    const title = session.title ?? "Training session";
    return { id: session.id, title, label: days.from ? `${title} (${dayLabel(days.from)})` : title, ...days };
  });
}
