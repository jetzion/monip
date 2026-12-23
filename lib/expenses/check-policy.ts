import type { Payload, PayloadRequest } from "payload";

import type { ExpenseReport } from "../../payload-types";
import { compareWithEstimate, type Comparison } from "./compare";
import { idOf } from "./hooks";
import { type HotelRate, type Policy, reportWarnings, type Warning } from "./policy";

type User = NonNullable<PayloadRequest["user"]>;
type Checks = {
  warnings: Warning[];
  comparison: Comparison | null;
  /** Other reports with some of the same training. */
  shared: string[];
};

const sessionIds = ({ sessions }: Pick<ExpenseReport, "sessions">) => (sessions ?? []).map((session) => idOf(session)!);

/** The limits in force; read without the claimant's access, which does not include the settings page. */
export const expensePolicy = (payload: Payload, req?: PayloadRequest): Promise<Policy> => payload.findGlobal({ slug: "expense-policy", depth: 0, req });

/** The claimant's other reports, as far as this person may know them: a supervisor is not told of a draft they cannot open. */
async function otherReports(report: ExpenseReport, user: User, payload: Payload, req?: PayloadRequest) {
  const claimant = idOf(report.claimant);
  if (!claimant) return [];
  const { docs } = await payload.find({
    collection: "expense-reports",
    where: { and: [{ claimant: { equals: claimant } }, { id: { not_equals: report.id } }, { status: { not_equals: "rejected" } }] },
    select: { number: true, lines: true, sessions: true },
    pagination: false,
    depth: 0,
    req,
    user,
    overrideAccess: false,
  });
  return docs;
}

/** The report's sessions with their estimates; whoever can open the report may see them. */
async function estimatedSessions(ids: number[], payload: Payload, req?: PayloadRequest) {
  if (!ids.length) return [];
  const { docs } = await payload.find({
    collection: "training-sessions",
    where: { id: { in: ids } },
    select: { title: true, travel: true, estimate: true, cruiseCopy: { startPort: true } },
    pagination: false,
    depth: 0,
    req,
  });
  return docs;
}

/** The dearest usual hotel rate among the training's ports (the port's own, else the default); null when none is set. */
async function hotelRate(ports: string[], payload: Payload, req?: PayloadRequest): Promise<HotelRate | null> {
  if (!ports.length) return null;
  const [{ docs }, costs] = await Promise.all([
    payload.find({ collection: "port-time-zones", where: { port: { in: ports } }, select: { port: true, hotelPerNight: true }, pagination: false, depth: 0, req }),
    payload.findGlobal({ slug: "training-costs", depth: 0, req }),
  ]);
  const rates = ports.map((port) => ({ port, perNight: docs.find((zone) => zone.port === port)?.hotelPerNight || costs.night || 0 }));
  // A port without any rate leaves nothing to compare with.
  return rates.some(({ perNight }) => !perNight) ? null : rates.reduce((dearest, rate) => (rate.perNight > dearest.perNight ? rate : dearest));
}

/** The report against the policy, the claimant's other reports, and its training's estimates. */
export async function checkReport(report: ExpenseReport, policy: Policy, user: User, payload: Payload, req?: PayloadRequest): Promise<Checks> {
  const ids = sessionIds(report);
  const others = await otherReports(report, user, payload, req);
  const sessions = await estimatedSessions(ids, payload, req);
  const comparison = compareWithEstimate(report.lines ?? [], sessions);
  const ports = [...new Set(sessions.flatMap(({ cruiseCopy }) => cruiseCopy?.startPort ?? []))];
  const hotel = report.lines?.some(({ category }) => category === "lodging") ? await hotelRate(ports, payload, req) : null;
  return {
    warnings: reportWarnings(report, others, comparison, policy, new Date(), hotel),
    comparison,
    shared: others.filter((other) => sessionIds(other).some((id) => ids.includes(id))).flatMap(({ number }) => number ?? []),
  };
}
