"use client";

import { usePathname, useRouter } from "next/navigation";

import type { ListParams } from "@/lib/expenses/list";
import { REPORT_STATUSES } from "@/lib/expenses/options";

type Option = { label: string; value: string };
type Key = "status" | "claimant" | "from" | "to";

/** Status, person (for those who see other people's reports), and dates, kept in the URL. */
export function ExpenseFilters({ params, claimants }: { params: ListParams; claimants: Option[] }) {
  const router = useRouter();
  const pathname = usePathname();

  const apply = (key: Key, value: string) => {
    const query = new URLSearchParams(window.location.search);
    if (value) query.set(key, value);
    else query.delete(key);
    query.delete("page");
    router.push(`${pathname}?${query}`);
  };
  const choice = (key: Key, label: string, all: string, options: readonly Option[]) => (
    <div className="training-form__field">
      <label htmlFor={`expenses-${key}`}>{label}</label>
      <select id={`expenses-${key}`} className="training-form__time" value={params[key]} onChange={(event) => apply(key, event.target.value)}>
        <option value="">{all}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
  // Applied on leaving the field: a date is not complete while it is typed.
  const day = (key: Key, label: string) => (
    <div className="training-form__field">
      <label htmlFor={`expenses-${key}`}>{label}</label>
      <input
        key={params[key]}
        id={`expenses-${key}`}
        type="date"
        className="training-form__time"
        defaultValue={params[key]}
        onBlur={(event) => event.target.value !== params[key] && apply(key, event.target.value)}
      />
    </div>
  );

  return (
    <div className="training-calendar__filters" role="group" aria-label="Filter expense reports">
      {choice("status", "Status", "All statuses", REPORT_STATUSES)}
      {claimants.length > 0 && choice("claimant", "Person", "Everyone", claimants)}
      {day("from", "Started from")}
      {day("to", "Started to")}
    </div>
  );
}
