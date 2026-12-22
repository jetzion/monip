import type { Where } from "payload";

import { REPORT_STATUSES } from "./options";

export type ListParams = { status: string; claimant: string; from: string; to: string; page: number };

const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** The filters in the URL; anything unknown is ignored. */
export function readListParams(searchParams: Record<string, unknown> | undefined): ListParams {
  const text = (key: string) => (typeof searchParams?.[key] === "string" ? (searchParams[key] as string) : "");
  const day = (key: string) => (isDay(text(key)) ? text(key) : "");
  return {
    status: REPORT_STATUSES.some(({ value }) => value === text("status")) ? text("status") : "",
    claimant: /^\d{1,9}$/.test(text("claimant")) ? text("claimant") : "",
    from: day("from"),
    to: day("to"),
    page: /^[1-9]\d{0,5}$/.test(text("page")) ? Number(text("page")) : 1,
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The query for the filters; dates are when the report was started, both days included. */
export function listWhere({ status, claimant, from, to }: ListParams): Where {
  const and: Where[] = [];
  if (status) and.push({ status: { equals: status } });
  if (claimant) and.push({ claimant: { equals: Number(claimant) } });
  if (from) and.push({ createdAt: { greater_than_equal: `${from}T00:00:00.000Z` } });
  if (to) and.push({ createdAt: { less_than: new Date(Date.parse(to) + DAY_MS).toISOString() } });
  return { and };
}

/** The same list on another page, keeping the filters. */
export function pageHref(params: ListParams, page: number): string {
  const query = new URLSearchParams();
  for (const key of ["status", "claimant", "from", "to"] as const) if (params[key]) query.set(key, params[key]);
  if (page > 1) query.set("page", String(page));
  return `?${query}`;
}
