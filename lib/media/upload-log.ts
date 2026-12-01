import type {
  CollectionAfterChangeHook,
  CollectionAfterOperationHook,
  CollectionBeforeOperationHook,
  Payload,
  PayloadRequest,
  Plugin,
} from "payload";

/**
 * Temporary: logs each step of a media upload, to find where some uploads hang until the
 * 300 s function timeout. The last step logged for a hung request shows where it stopped.
 */
export function logUploadStep(req: PayloadRequest, step: string) {
  const file = req.file?.name ?? "";
  req.payload.logger.info(`[upload] ${step}${file ? ` (${file})` : ""}`);
}

/** Runs after Payload has read the uploaded file back from Blob. */
export const logUploadStart: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if ((operation === "create" || operation === "update") && req.file) logUploadStep(req, `${operation}: file read`);
  return args;
};

export const logUploadSaved: CollectionAfterChangeHook = ({ doc, req }) => {
  if (req.file) logUploadStep(req, `saved #${doc.id}`);
  return doc;
};

export const logUploadDone: CollectionAfterOperationHook = ({ operation, req, result }) => {
  if (operation === "create" || operation === "updateByID") logUploadStep(req, `${operation}: done`);
  return result;
};

type PoolStats = { totalCount: number; idleCount: number; waitingCount: number };
const STALL_MS = 5_000;

function poolStats(payload: Payload) {
  const pool = (payload.db as unknown as { pool?: PoolStats }).pool;
  return pool ? `pool total ${pool.totalCount}, idle ${pool.idleCount}, waiting ${pool.waitingCount}` : "no pool";
}

/** Logs when `promise` has not settled after STALL_MS, and once more if it settles later. */
async function watch<T>(payload: Payload, label: string, promise: Promise<T>): Promise<T> {
  const started = Date.now();
  let stalled = false;
  const timer = setTimeout(() => {
    stalled = true;
    payload.logger.info(`[upload] STALLED ${label} after ${STALL_MS} ms (${poolStats(payload)})`);
  }, STALL_MS);
  try {
    return await promise;
  } finally {
    clearTimeout(timer);
    if (stalled) payload.logger.info(`[upload] ${label} settled after ${Date.now() - started} ms`);
  }
}

/**
 * Temporary plugin: reports a media upload stuck before `beforeOperation` - reading the
 * file back from Blob, or waiting for a database connection to begin the transaction.
 */
export const uploadStallPlugin: Plugin = (config) => {
  const media = config.collections?.find((collection) => collection.slug === "media");
  const upload = media?.upload;
  if (upload && typeof upload === "object" && upload.handlers) {
    upload.handlers = upload.handlers.map(
      (handler) =>
        (async (req, args) => {
          if (req.method !== "POST") return handler(req, args);
          req.payload.logger.info(`[upload] blob read: start (${args.params.filename}; ${poolStats(req.payload)})`);
          const response = await watch(req.payload, `blob read (${args.params.filename})`, Promise.resolve(handler(req, args)));
          req.payload.logger.info(`[upload] blob read: response ${response?.status} (${args.params.filename})`);
          return response;
        }) as typeof handler,
    );
  }
  const onInit = config.onInit;
  config.onInit = async (payload) => {
    const begin = payload.db.beginTransaction.bind(payload.db);
    payload.db.beginTransaction = (options) => watch(payload, "db: begin transaction", begin(options));
    await onInit?.(payload);
  };
  return config;
};
