import { commitTransaction, initTransaction, killTransaction, type PayloadRequest } from "payload";

/** Runs the work in one database transaction: all of it is saved, or none. */
export async function inTransaction<T>(req: PayloadRequest, work: () => Promise<T>): Promise<T> {
  const owns = await initTransaction(req);
  try {
    const result = await work();
    if (owns) await commitTransaction(req);
    return result;
  } catch (error) {
    if (owns) await killTransaction(req);
    throw error;
  }
}
