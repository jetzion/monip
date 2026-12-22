import { APIError, type CollectionBeforeChangeHook, type CollectionBeforeLoginHook } from "payload";

/** A public error with an explicit name (production bundling empties class names). */
function refusal(message: string, status: number) {
  const error = new APIError(message, status, undefined, true);
  error.name = "APIError";
  return error;
}

/** True when this save turns the account off (it was on, or is new). */
export const turnsOff = (active: unknown, wasActive: unknown) => active === false && wasActive !== false;

/** Accounts turned off cannot sign in; the account and its history stay. */
export const blockInactiveLogin: CollectionBeforeLoginHook = ({ user }) => {
  if (user.active === false) throw refusal("This account is turned off. Ask an admin to turn it back on.", 401);
  return user;
};

/**
 * Turning an account off signs the person out everywhere (their sessions are removed).
 * Nobody can turn off their own account, so an admin cannot lock themselves out.
 */
export const signOutWhenTurnedOff: CollectionBeforeChangeHook = ({ data, originalDoc, req }) => {
  if (!turnsOff(data.active, originalDoc?.active)) return data;
  if (originalDoc && req.user && originalDoc.id === req.user.id) {
    throw refusal("You cannot turn off your own account.", 400);
  }
  return { ...data, sessions: [] };
};

/** Optional phone: digits, spaces, and + ( ) - . only, at least 6 digits. */
export function phoneError(value: string | null | undefined): string | true {
  if (!value?.trim()) return true;
  const digits = value.replace(/\D/g, "").length;
  return /^\+?[\d\s().-]+$/.test(value.trim()) && digits >= 6 ? true : "Use digits, spaces, and + ( ) - only, for example +1 305 555 0100.";
}
