import { handleSchedule } from "@vercel/schedules";

import { deleteLeftovers } from "@/lib/concepts/leftovers";
import { getPayloadClient } from "@/lib/payload";

/**
 * Every night (vercel.json "schedules"): deletes concept files and quotes that were uploaded but
 * never saved. On Vercel its trigger makes this function private: only the scheduler can call it.
 */
export const POST = handleSchedule(async ({ scheduledAt }) => {
  const storeId = process.env.RECEIPTS_STORE_ID;
  if (!storeId) return;
  const payload = await getPayloadClient();
  const deleted = await deleteLeftovers(payload, storeId, scheduledAt);
  payload.logger.info({ msg: "Upload cleanup", deleted });
});
