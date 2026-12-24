import { describe, expect, it } from "vitest";

import { dashboardActions, dashboardTiles, newestFirst, timeAgo } from "./dashboard";

const now = new Date("2026-11-30T12:00:00Z");
const labels = (role: string | undefined) => dashboardTiles(role, now).map((tile) => tile.label);

describe("dashboardTiles", () => {
  it("shows admins inquiries, products, and training", () => {
    expect(labels("admin")).toEqual(["Inquiries, last 30 days", "Published products", "Product drafts", "Training, next 30 days", "Expenses to review"]);
  });

  it("shows editors products only, never inquiries, training, or expenses", () => {
    expect(labels("editor")).toEqual(["Published products", "Product drafts"]);
  });

  it("shows trainers training and their expenses, never website content", () => {
    expect(labels("trainer")).toEqual(["Training, next 30 days", "Expense reports to finish"]);
  });

  it("shows supervisors training and expenses to review, and employees their expenses", () => {
    expect(labels("supervisor")).toEqual(["Training, next 30 days", "Expenses to review"]);
    expect(labels("employee")).toEqual(["Expense reports to finish"]);
  });

  it("shows nothing without a role", () => {
    expect(labels(undefined)).toEqual([]);
  });

  it("counts training from now to 30 days ahead, without canceled sessions", () => {
    const training = dashboardTiles("trainer", now)[0];
    expect(training.where).toEqual({
      and: [
        { startsAt: { greater_than_equal: "2026-11-30T12:00:00.000Z" } },
        { startsAt: { less_than: "2026-12-30T12:00:00.000Z" } },
        { canceled: { not_equals: true } },
      ],
    });
  });

  it("counts inquiries from the last 30 days", () => {
    expect(dashboardTiles("admin", now)[0].where).toEqual({ createdAt: { greater_than_equal: "2026-10-31T12:00:00.000Z" } });
  });
});

describe("empty counts", () => {
  it("say something friendlier than 0", () => {
    expect(dashboardTiles("admin", now).map((tile) => tile.empty)).toEqual(["None yet", "None yet", "None waiting", "None planned", "All caught up"]);
  });
});

describe("dashboardActions", () => {
  it("gives each role exactly one primary action", () => {
    for (const role of ["admin", "editor", "trainer", "supervisor", "employee"]) {
      expect(dashboardActions(role).filter((action) => action.primary)).toHaveLength(1);
    }
  });

  it("gives trainers training and expense actions only", () => {
    expect(dashboardActions("trainer").map((action) => action.label)).toEqual(["Schedule training", "Training planner", "New expense report"]);
  });

  it("gives supervisors training and expense actions, and employees expenses only (no website shortcuts)", () => {
    expect(dashboardActions("supervisor").map((action) => action.label)).toEqual(["Schedule training", "Training planner", "New expense report"]);
    expect(dashboardActions("employee").map((action) => action.label)).toEqual(["New expense report"]);
  });
});

describe("newestFirst", () => {
  const item = (title: string, updatedAt: string) => ({ id: title, collection: "pages" as const, label: "Page", title, updatedAt });

  it("sorts across sources by last edit and keeps the limit", () => {
    const items = [item("a", "2026-11-01T00:00:00.000Z"), item("b", "2026-11-03T00:00:00.000Z"), item("c", "2026-11-02T00:00:00.000Z")];
    expect(newestFirst(items, 2).map((entry) => entry.title)).toEqual(["b", "c"]);
  });
});

describe("timeAgo", () => {
  it.each([
    ["2026-11-30T11:59:40Z", "just now"],
    ["2026-11-30T11:55:00Z", "5 minutes ago"],
    ["2026-11-30T09:00:00Z", "3 hours ago"],
    ["2026-11-29T12:00:00Z", "yesterday"],
    ["2026-11-25T12:00:00Z", "5 days ago"],
  ])("%s is %s", (date, expected) => {
    expect(timeAgo(date, now)).toBe(expected);
  });
});

describe("tile sections", () => {
  it("colour each count by its menu group", () => {
    expect(dashboardTiles("admin", now).map((tile) => tile.section)).toEqual(["inbox", "website", "website", "training", "expenses"]);
  });
});
