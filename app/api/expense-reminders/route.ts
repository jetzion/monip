import { handleSchedule } from "@vercel/schedules";

import { remindTrainers } from "@/lib/expenses/reminders";
import { getPayloadClient } from "@/lib/payload";

/**
 * Every morning (vercel.json "schedules"): reminds trainers of trips without an expense
 * report. On Vercel its trigger makes this function private: only the scheduler can call it.
 */
export const POST = handleSchedule(async ({ scheduledAt }) => {
  const payload = await getPayloadClient();
  const reminded = await remindTrainers(payload, scheduledAt.toISOString().slice(0, 10));
  payload.logger.info({ msg: "Expense reminders", reminded });
});
