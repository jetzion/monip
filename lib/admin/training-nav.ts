export type TrainingTab = { label: string; path: string };

const TABS: TrainingTab[] = [
  { label: "Schedule", path: "/collections/training-sessions" },
  { label: "Planner", path: "/training-planner" },
  { label: "Report", path: "/training-report" },
  { label: "Expenses", path: "/collections/expense-reports" },
  { label: "Preferences", path: "/training-preferences" },
  { label: "Fleet schedule", path: "/collections/cruise-sailings" },
  { label: "Trainers", path: "/collections/trainers" },
  { label: "Port time zones", path: "/collections/port-time-zones" },
];

/** Settings: Admins change them, Supervisors view them; not in trainers' navigation. */
const SETTINGS: TrainingTab[] = [
  { label: "Costs", path: "/globals/training-costs" },
  { label: "Expense policy", path: "/globals/expense-policy" },
];

/** The training pages a role sees in the training tab bar, in order. */
export function trainingTabs(role: string | null | undefined): TrainingTab[] {
  return role === "admin" || role === "supervisor" ? [...TABS, ...SETTINGS] : TABS;
}

/** The tab whose page (or a page under it) is open, if any. */
export function currentTab(pathname: string, admin: string, tabs: TrainingTab[]): TrainingTab | undefined {
  return tabs.find((tab) => pathname === admin + tab.path || pathname.startsWith(`${admin}${tab.path}/`));
}
