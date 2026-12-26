import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { canDeleteUser, canUpdateUser, isPromptOwner, keepOwnerEmail, promptOwnerOnly } from "./prompt-owner";

const user = (email: string, role = "admin", id = 1) => ({ id, collection: "users", email, role });
const owner = user("owner@example.com");
const admin = user("admin@example.com", "admin", 2);
const as = (who: object | null) => ({ req: { user: who } }) as never;
const notOwner = { email: { not_equals: "owner@example.com" } };

beforeEach(() => vi.stubEnv("AI_PROMPT_OWNER_EMAIL", "Owner@example.com "));
afterEach(() => vi.unstubAllEnvs());

describe("the prompt owner", () => {
  it("is only the account named on the server", () => {
    expect(isPromptOwner(owner)).toBe(true);
    expect([admin, null, { ...owner, collection: "others" }, user("")].map(isPromptOwner)).toEqual([false, false, false, false]);
    expect(promptOwnerOnly(as(admin))).toBe(false);
  });

  it("is nobody when the setting is missing", () => {
    vi.stubEnv("AI_PROMPT_OWNER_EMAIL", "");
    expect([owner, user("")].map(isPromptOwner)).toEqual([false, false]);
    expect(canUpdateUser(as(admin))).toBe(true);
  });

  it("keeps their account from other admins", () => {
    expect(canUpdateUser(as(admin))).toEqual(notOwner);
    expect(canUpdateUser(as(owner))).toBe(true);
    expect(canUpdateUser(as(user("t@example.com", "trainer", 3)))).toEqual({ id: { equals: 3 } });
    expect(canUpdateUser(as(null))).toBe(false);
    expect(canDeleteUser(as(admin))).toEqual(notOwner);
    expect(canDeleteUser(as(user("t@example.com", "trainer", 3)))).toBe(false);
  });

  it("keeps their email from other accounts", () => {
    const save = (who: object | null, email: string, before?: string) =>
      keepOwnerEmail({ data: { email }, originalDoc: before ? { email: before } : undefined, req: { user: who } } as never);
    expect(() => save(admin, "OWNER@example.com")).toThrow("cannot be used");
    expect(() => save(admin, "owner@example.com", "admin@example.com")).toThrow("cannot be used");
    expect(save(owner, "owner@example.com", "owner@example.com")).toEqual({ email: "owner@example.com" });
    expect(save(null, "owner@example.com")).toEqual({ email: "owner@example.com" });
  });
});
