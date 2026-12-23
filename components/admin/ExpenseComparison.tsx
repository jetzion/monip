import type { Comparison, CompareRow } from "@/lib/expenses/compare";
import { dollars } from "@/lib/expenses/view";

/** "+$210.00 (35% over)": what was approved, or claimed until then, against the estimate. */
function difference({ estimated, claimed, approved }: CompareRow): string {
  if (estimated === null) return "";
  const actual = approved ?? claimed;
  const change = actual - estimated;
  if (Math.abs(change) < 0.005) return "On estimate";
  const percent = estimated > 0 ? ` (${Math.round((Math.abs(change) / estimated) * 100)}% ${change > 0 ? "over" : "under"})` : "";
  return `${change > 0 ? "+" : "-"}${dollars(Math.abs(change))}${percent}`;
}

/** The trip's estimated and actual costs (lib/expenses/compare.ts). `shared` are other reports with the same training. */
export function ExpenseComparison({ comparison, shared }: { comparison: Comparison; shared: string[] }) {
  const { rows, missing } = comparison;
  const isApproved = rows.some(({ approved }) => approved !== null);
  return (
    <section className="expense-compare" aria-labelledby="expense-compare-title">
      <h2 id="expense-compare-title">Compared with the estimate</h2>
      {rows.length > 0 && (
        <div className="expense-compare__scroll" role="group" aria-labelledby="expense-compare-title" tabIndex={0}>
          <table aria-labelledby="expense-compare-title">
            <thead>
              <tr>
                <th scope="col">Cost</th>
                <th scope="col">Estimated</th>
                <th scope="col">Claimed</th>
                {isApproved && <th scope="col">Approved</th>}
                <th scope="col">Difference</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td>{row.estimated === null ? "No estimate" : dollars(row.estimated)}</td>
                  <td>{dollars(row.claimed)}</td>
                  {isApproved && <td>{dollars(row.approved)}</td>}
                  <td>{difference(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {missing.length > 0 && <p>No estimate was made for: {missing.join("; ")}. The estimated amounts are incomplete.</p>}
      {shared.length > 0 && <p>The same training is also on {shared.join(", ")}. Each report is compared with the full estimate.</p>}
      <p>Estimates come from the Training Schedule. Company card expenses are included.</p>
    </section>
  );
}
