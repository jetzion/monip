import type { Payload } from "payload";
import { expect, it, vi } from "vitest";

import { remindTrainers } from "./reminders";

const session = (over: object = {}) => ({
  id: 3,
  title: "Departure day training",
  trainer: 8,
  travel: { departureCity: "Orlando", departureDate: "2027-01-03T12:00:00.000Z", returnDate: "2027-01-06T12:00:00.000Z" },
  startsAt: "2027-01-04T14:00:00.000Z",
  endsAt: "2027-01-04T16:00:00.000Z",
  timeZone: "America/New_York",
  ...over,
});

async function remind(today: string, { sessions = [session()], accounts = [{ id: 1, email: "sam@example.com" }], reports = 0, settings = {} } = {}) {
  const emails: { to: string[]; text: string }[] = [];
  const count = vi.fn(async () => ({ totalDocs: reports }));
  const payload = {
    findGlobal: async () => ({ emailTrainers: true, submitWithin: 30, ...settings }),
    find: async ({ collection }: { collection: string }) => ({ docs: collection === "users" ? accounts : sessions }),
    count,
    sendEmail: async (email: { to: string[]; text: string }) => void emails.push(email),
  } as unknown as Payload;
  return { reminded: await remindTrainers(payload, today), emails };
}

it("reminds a trainer once, 25 days after coming home", async () => {
  expect((await remind("2027-01-30")).reminded).toBe(0);
  const { reminded, emails } = await remind("2027-01-31");
  expect(reminded).toBe(1);
  expect(emails).toHaveLength(1);
  expect(emails[0].to).toEqual(["sam@example.com"]);
  expect(emails[0].text).toContain("ended on 6 Jan 2027");
  expect(emails[0].text).toContain("within the next 5 days");
  expect((await remind("2027-02-01")).reminded).toBe(0);
});

it("follows the policy's deadline", async () => {
  expect((await remind("2027-02-15", { settings: { submitWithin: 45 } })).reminded).toBe(1);
  expect((await remind("2027-01-31", { settings: { emailTrainers: false } })).reminded).toBe(0);
});

it("reminds nobody with a report, without a trip, or without an account", async () => {
  expect((await remind("2027-01-31", { reports: 1 })).reminded).toBe(0);
  expect((await remind("2027-01-29", { sessions: [session({ travel: {} })] })).reminded).toBe(0);
  expect((await remind("2027-01-31", { accounts: [] })).reminded).toBe(0);
});
