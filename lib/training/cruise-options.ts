import { sql } from "@payloadcms/db-postgres";
import type { Payload } from "payload";

import type { CruiseCombo } from "./cruise-choice";

/**
 * Distinct cruise line, ship, and start port combinations of sailings starting
 * on or after a day (about 600 rows, against 10,000+ sailings), each with
 * whether one of those sailings has both an arrival and a departure time, and
 * whether one has either. One SQL query, since findDistinct handles a single
 * field. Bypasses access control: callers must already have checked the user
 * is an admin.
 */
export async function upcomingCruiseCombos(payload: Payload, fromDay: string): Promise<CruiseCombo[]> {
  const { rows } = await payload.db.drizzle.execute<{
    cruise_line: string;
    ship: string;
    start_port: string;
    with_both: boolean;
    with_either: boolean;
  }>(sql`
    select cruise_line, ship, start_port,
      bool_or(coalesce(arrival, '') <> '' and coalesce(departure, '') <> '') as with_both,
      bool_or(coalesce(arrival, '') <> '' or coalesce(departure, '') <> '') as with_either
    from cruise_sailings
    where start_date >= ${fromDay}::date and coalesce(start_port, '') <> ''
    group by cruise_line, ship, start_port
    order by cruise_line, ship, start_port
  `);
  return rows.map((row) => ({
    cruiseLine: row.cruise_line,
    ship: row.ship,
    port: row.start_port,
    withBoth: row.with_both,
    withEither: row.with_either,
  }));
}
