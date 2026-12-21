import { shiftMonth } from "../calendar";

/** A line under the days a session covers on the planner's mini calendars. */
export type CalendarMark = {
  /** Unique: "p<index>" for a proposal, "m<index>" for a move, "s<id>" for a scheduled session. */
  key: string;
  /** First and last day, "YYYY-MM-DD", inclusive. */
  first: string;
  last: string;
  color: string;
  /** Hover text and accessible name. */
  label: string;
  /** Selected: ticked to accept. Proposed: not ticked. Scheduled: already in the Training Schedule. */
  kind: "selected" | "proposed" | "scheduled";
};

const ORDER: Record<CalendarMark["kind"], number> = { selected: 0, proposed: 1, scheduled: 2 };

/** `count` consecutive months ("YYYY-MM"), starting with the month of `first`. */
export const monthsFrom = (first: string, count: number): string[] =>
  Array.from({ length: count }, (_, index) => shiftMonth(first.slice(0, 7), index));

/** Marks on each day: selected first, then proposed, then scheduled; each kind earliest first. */
export function marksOnDays(marks: CalendarMark[], days: string[]): Map<string, CalendarMark[]> {
  const sorted = [...marks].sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || a.first.localeCompare(b.first));
  return new Map(days.map((day) => [day, sorted.filter((mark) => mark.first <= day && day <= mark.last)]));
}
