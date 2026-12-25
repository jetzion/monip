import { sql, type PostgresAdapter } from "@payloadcms/db-postgres";
import type { PayloadRequest } from "payload";

/**
 * Makes saves that share a key wait for each other until the current transaction ends:
 * "numbers" for giving out report numbers, "report-12" for changing one report, "concept-12" for one product concept.
 */
export async function lockUntilSaved(key: string, req: PayloadRequest) {
  const transaction = (req.payload.db as unknown as PostgresAdapter).sessions[String(await req.transactionID)];
  if (!transaction) throw new Error("These saves need a database transaction.");
  await transaction.db.execute(sql`select pg_advisory_xact_lock(hashtext(${`expenses-${key}`}))`);
}
