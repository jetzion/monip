import { Button } from "@payloadcms/ui";
import Image from "next/image";
import Link from "next/link";
import type { Payload, ServerProps, TypedUser } from "payload";
import type { CSSProperties } from "react";

import { dashboardActions, dashboardTiles, newestFirst, RECENT_SOURCES, type RecentItem, timeAgo } from "@/lib/admin/dashboard";
import type { Media } from "@/payload-types";

const RECENT_LIMIT = 6;

/** A menu page's icon, for the CSS that draws it (admin-theme.scss). */
const iconStyle = (slug: string) => ({ "--icon": `url("/admin-icons/${slug}.svg")` }) as CSSProperties;

/**
 * Top of the admin dashboard: a welcome, counts that link to their lists,
 * shortcuts to common tasks, and (for admins and editors) the content edited
 * most recently. Queries respect access control, and each role sees only its
 * own tiles (see lib/admin/dashboard.ts).
 */
export async function DashboardOverview({ payload, user }: ServerProps) {
  if (!user) return null;
  const admin = payload.config.routes.admin;
  const now = new Date();
  const tiles = dashboardTiles(user.role, now, user.id);
  const isContentUser = user.role === "admin" || user.role === "editor";
  const [counts, recent] = await Promise.all([
    Promise.all(
      tiles.map(async (tile) => (await payload.count({ collection: tile.collection, where: tile.where, overrideAccess: false, user })).totalDocs),
    ),
    isContentUser ? recentlyEdited(payload, user) : [],
  ]);

  return (
    <section className="dashboard-overview" aria-labelledby="dashboard-welcome">
      <div className="dashboard-overview__banner">
        <h1 id="dashboard-welcome">Welcome back{user.firstName ? `, ${user.firstName}` : ""}</h1>
        {tiles.length > 0 && (
          <ul className="dashboard-overview__stats">
            {tiles.map((tile, index) => (
              <li key={tile.label} data-section={tile.section}>
                <Link href={admin + tile.path} style={iconStyle(tile.collection)}>
                  {counts[index] > 0 ? (
                    <span className="dashboard-overview__value">{counts[index]}</span>
                  ) : (
                    <span className="dashboard-overview__value dashboard-overview__value--empty">{tile.empty}</span>
                  )}
                  <span className="dashboard-overview__label">{tile.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="dashboard-overview__actions">
          {dashboardActions(user.role).map((action) => (
            <Button
              key={action.label}
              el="link"
              url={action.site ? action.path : admin + action.path}
              newTab={action.site}
              buttonStyle={action.primary ? "primary" : "secondary"}
              size="medium"
              margin={false}
            >
              {action.label}
            </Button>
          ))}
        </div>
      </div>
      {recent.length > 0 && (
        <div className="dashboard-overview__recent">
          <h2>Recently edited</h2>
          <ul>
            {recent.map((item) => (
              <li key={`${item.collection}-${item.id}`}>
                {item.imageUrl ? (
                  <Image className="dashboard-overview__thumb" src={item.imageUrl} alt="" width={44} height={44} />
                ) : (
                  <span className="dashboard-overview__thumb" style={iconStyle(item.collection)} />
                )}
                <Link href={`${admin}/collections/${item.collection}/${item.id}`}>{item.title}</Link>
                <span className="dashboard-overview__type">{item.label}</span>
                <span className="dashboard-overview__when">{timeAgo(item.updatedAt, now)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** The latest edits (drafts included) across the content collections. */
async function recentlyEdited(payload: Payload, user: TypedUser): Promise<RecentItem[]> {
  const lists = await Promise.all(
    RECENT_SOURCES.map(async (source) => {
      const { docs } = await payload.find({
        collection: source.collection,
        sort: "-updatedAt",
        limit: RECENT_LIMIT,
        depth: 1,
        draft: true,
        select: { [source.titleField]: true, updatedAt: true, ...("imageField" in source && { [source.imageField]: true }) },
        populate: { media: { url: true, filename: true, updatedAt: true } },
        overrideAccess: false,
        user,
      });
      return docs.map((doc) => {
        const fields = doc as unknown as Record<string, unknown>;
        const image = "imageField" in source ? (fields[source.imageField] as Media | number | null | undefined) : null;
        return {
          id: doc.id,
          collection: source.collection,
          label: source.label,
          title: String(fields[source.titleField] ?? "Untitled"),
          updatedAt: String(fields.updatedAt),
          imageUrl: (typeof image === "object" && image?.url) || undefined,
        };
      });
    }),
  );
  return newestFirst(lists.flat(), RECENT_LIMIT);
}
