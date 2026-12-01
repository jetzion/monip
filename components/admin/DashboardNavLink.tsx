import { LayoutDashboard } from "lucide-react";
import Link from "next/link";
import type { ServerProps } from "payload";

/**
 * "Dashboard" at the top of the left menu, above the groups. Marked as the
 * current page on the dashboard, like Payload's own menu links.
 */
export function DashboardNavLink({ payload, viewType }: ServerProps) {
  const current = viewType === "dashboard";
  return (
    <Link
      href={payload.config.routes.admin}
      className="nav__link dashboard-nav-link"
      id="nav-dashboard"
      aria-current={current ? "page" : undefined}
      prefetch={false}
    >
      {current && <div className="nav__link-indicator" />}
      <LayoutDashboard className="dashboard-nav-link__icon" size={16} aria-hidden="true" />
      <span className="nav__link-label">Dashboard</span>
    </Link>
  );
}
