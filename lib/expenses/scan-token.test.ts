import { beforeAll, expect, it, vi } from "vitest";

import { readScanToken, SCAN_MINUTES, scanToken } from "./scan-token";

const now = new Date("2026-12-22T12:00:00Z");
beforeAll(() => void vi.stubEnv("PAYLOAD_SECRET", "test"));

it("allows its own person and report until it expires", () => {
  const token = scanToken(3, 12, now);
  expect(readScanToken(token, now)).toMatchObject({ user: 3, report: 12 });
  expect(readScanToken(token, new Date(now.getTime() + SCAN_MINUTES * 60_000))).toBeNull();
});

it("refuses anything changed, malformed, or signed with another secret", () => {
  const token = scanToken(3, 12, now);
  expect(readScanToken(token.replace(/^3\.12/, "3.13"), now)).toBeNull();
  expect(readScanToken(token.replace(/^3/, "4"), now)).toBeNull();
  for (const bad of [null, "", "a.b.c.d", token.slice(0, -1), `${token}x`]) expect(readScanToken(bad, now)).toBeNull();
  vi.stubEnv("PAYLOAD_SECRET", "other");
  expect(readScanToken(token, now)).toBeNull();
  vi.stubEnv("PAYLOAD_SECRET", "test");
});
