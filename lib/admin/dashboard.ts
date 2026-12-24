import type { CollectionSlug, Where } from "payload";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The admin menu group a tile belongs to; it takes that group's colour. */
export type DashboardSection = "inbox" | "website" | "training" | "expenses";

/** A count shown at the top of the dashboard, linking to the list it counts. */
export type DashboardTile = {
  label: string;
  section: DashboardSection;
  /** Admin path the tile links to, after the admin route. */
  path: string;
  collection: CollectionSlug;
  where: Where;
  /** Shown instead of 0. */
  empty: string;
};

/** A button under the counts. */
export type DashboardAction = {
  label: string;
  /** Admin path after the admin route, or a site path when `site` is true. */
  path: string;
  primary?: boolean;
  site?: boolean;
};

/** The counts each role sees: content for admins and editors, inquiries for admins, training for admins, trainers, and supervisors, expenses for all but editors. */
export function dashboardTiles(role: string | undefined, now: Date, userId?: number): DashboardTile[] {
  const tiles: DashboardTile[] = [];
  if (role === "admin") {
    tiles.push({
      label: "Inquiries, last 30 days",
      section: "inbox",
      path: "/collections/inquiries",
      collection: "inquiries",
      where: { createdAt: { greater_than_equal: new Date(now.getTime() - 30 * DAY_MS).toISOString() } },
      empty: "None yet",
    });
  }
  if (role === "admin" || role === "editor") {
    tiles.push(
      {
        label: "Published products",
        section: "website",
        path: "/collections/products?where[_status][equals]=published",
        collection: "products",
        where: { _status: { equals: "published" } },
        empty: "None yet",
      },
      {
        label: "Product drafts",
        section: "website",
        path: "/collections/products?where[_status][equals]=draft",
        collection: "products",
        where: { _status: { equals: "draft" } },
        empty: "None waiting",
      },
    );
  }
  if (role === "admin" || role === "trainer" || role === "supervisor") {
    tiles.push({
      label: "Training, next 30 days",
      section: "training",
      path: "/collections/training-sessions",
      collection: "training-sessions",
      where: {
        and: [
          { startsAt: { greater_than_equal: now.toISOString() } },
          { startsAt: { less_than: new Date(now.getTime() + 30 * DAY_MS).toISOString() } },
          { canceled: { not_equals: true } },
        ],
      },
      empty: "None planned",
    });
  }
  const expenses = { section: "expenses", collection: "expense-reports" } as const;
  if (role === "admin" || role === "supervisor") {
    // Their own reports are reviewed by someone else.
    tiles.push({
      ...expenses,
      label: "Expenses to review",
      path: "/collections/expense-reports?status=submitted",
      where: { and: [{ status: { equals: "submitted" } }, { claimant: { not_equals: userId } }] },
      empty: "All caught up",
    });
  }
  if (role === "trainer" || role === "employee") {
    tiles.push({
      ...expenses,
      label: "Expense reports to finish",
      path: "/collections/expense-reports",
      where: { status: { in: ["draft", "returned"] } },
      empty: "All done",
    });
  }
  return tiles;
}

/** Shortcuts to the most common tasks; one primary action per role. */
export function dashboardActions(role: string | undefined): DashboardAction[] {
  const newReport = { label: "New expense report", path: "/collections/expense-reports/create" };
  if (role === "employee") return [{ ...newReport, primary: true }];
  if (role === "trainer" || role === "supervisor") {
    return [
      { label: "Schedule training", path: "/collections/training-sessions", primary: true },
      { label: "Training planner", path: "/training-planner" },
      newReport,
    ];
  }
  return [
    { label: "Add product", path: "/collections/products/create", primary: true },
    { label: "Upload images", path: "/collections/media" },
    { label: "Edit home page", path: "/globals/home" },
    { label: "View website", path: "/", site: true },
  ];
}

/** Content collections in "Recently edited", with the fields that name and picture each item. */
export const RECENT_SOURCES = [
  { collection: "products", label: "Product", titleField: "name", imageField: "primaryImage" },
  { collection: "pages", label: "Page", titleField: "title", imageField: "image" },
  { collection: "success-stories", label: "Success story", titleField: "title", imageField: "featuredImage" },
  { collection: "services", label: "Service", titleField: "title", imageField: "image" },
  { collection: "clients", label: "Client", titleField: "name", imageField: "logo" },
  { collection: "offices", label: "Office", titleField: "name" },
] as const satisfies ReadonlyArray<{ collection: CollectionSlug; label: string; titleField: string; imageField?: string }>;

export type RecentItem = { id: number | string; collection: CollectionSlug; label: string; title: string; updatedAt: string; imageUrl?: string };

/** The most recently edited items across sources, newest first. */
export function newestFirst(items: RecentItem[], limit: number): RecentItem[] {
  return [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, limit);
}

const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["day", 24 * 60 * 60],
  ["hour", 60 * 60],
  ["minute", 60],
];
const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "5 minutes ago", "yesterday", "3 days ago": independent of the server's time zone. */
export function timeAgo(date: string, now: Date): string {
  const seconds = (new Date(date).getTime() - now.getTime()) / 1000;
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return "just now";
}
