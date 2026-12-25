"use client";

import { Button, ReactSelect } from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import { type CSSProperties, Fragment, useEffect, useState } from "react";

import type { CalendarMark } from "@/lib/training/planner/mini-calendar";
import type { MoveRow, ProposalRow } from "@/lib/training/planner/rows";
import type { ItemStatus } from "@/lib/training/planner/stored";
import type { TrainerOption } from "@/lib/training/trainer-options";

import { colorDotProps } from "./ColorDotLabel";
import { TrainingPlannerCalendars } from "./TrainingPlannerCalendars";
import { type Option, TrainingPlannerEdit } from "./TrainingPlannerEdit";
import { LOOKING_UP, useLookup } from "./TrainingPlannerLookup";
import { errorOf } from "./TrainingPlannerSettings";

type Props = {
  proposals: ProposalRow[];
  /** Each proposal's route (see tripKey), by its index in the plan; null without travel. */
  routes: (string | null)[];
  moves: MoveRow[];
  /** Each planned ship's cruises in the plan's dates, for editing. */
  cruises: Record<string, Option[]>;
  trainers: TrainerOption[];
  /** Trainers a proposal may be changed to (a trainer: only themself). */
  plannable: TrainerOption[];
  /** Months of the plan, its first and last day, and sessions already scheduled then. */
  months: string[];
  from: string;
  to: string;
  scheduled: CalendarMark[];
};

function Status({ status }: { status: ItemStatus | null }) {
  if (!status) return null;
  if (status.status === "accepted") return <span className="training-planner__accepted">Accepted</span>;
  return <span className="training-planner__failed">Not saved: {status.message}</span>;
}

/** Toggles one index in a set of ticked rows. */
const toggle = (set: Set<number>, index: number) => {
  const next = new Set(set);
  if (next.has(index)) next.delete(index);
  else next.add(index);
  return next;
};

/**
 * Proposed sessions and moves with tick boxes; Accept selected saves the ticked ones.
 * The Trainer dropdown shows one trainer's proposed sessions; ticks on hidden rows are kept.
 */
export function TrainingPlannerResults({ proposals, routes, moves, cruises, trainers, plannable, months, from, to, scheduled }: Props) {
  const router = useRouter();
  const open = (rows: { index: number; status: ItemStatus | null }[]) =>
    rows.filter((row) => row.status?.status !== "accepted").map((row) => row.index);
  const [pickedProposals, setPickedProposals] = useState(new Set<number>());
  const [pickedMoves, setPickedMoves] = useState(new Set<number>());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [trainerFilter, setTrainerFilter] = useState("");
  const filterOptions: Option[] = [
    { label: "All trainers", value: "" },
    ...trainers.filter((option) => proposals.some((row) => String(row.values.trainer) === option.value)),
  ];
  const shown = trainerFilter ? proposals.filter((row) => String(row.values.trainer) === trainerFilter) : proposals;
  const count = pickedProposals.size + pickedMoves.size;
  const openMoves = open(moves);
  const hidden = [...pickedProposals].filter((index) => !shown.some((row) => row.index === index)).length;
  const [shownRow, setShownRow] = useState<{ key: string } | null>(null);

  const lookup = useLookup();
  const costOf = (row: ProposalRow) => (row.cost === "Unknown" && lookup.routes.includes(routes[row.index] ?? "") ? LOOKING_UP : row.cost);
  const colorOf = (trainerId: number) => trainers.find((option) => option.value === String(trainerId))?.color ?? "var(--theme-elevation-400)";
  const marks: CalendarMark[] = [
    ...proposals
      .filter((row) => row.status?.status !== "accepted")
      .map((row): CalendarMark => ({
        key: `p${row.index}`,
        first: row.first,
        last: row.last,
        color: colorOf(row.values.trainer),
        label: `${row.when} · ${row.trainer} · ${row.ship}`,
        kind: pickedProposals.has(row.index) ? "selected" : "proposed",
      })),
    ...moves
      .filter((row) => row.status?.status !== "accepted")
      .map((row): CalendarMark => ({
        key: `m${row.index}`,
        first: row.first,
        last: row.last,
        color: colorOf(row.trainerId),
        label: `Move of ${row.ship} to ${row.to}`,
        kind: pickedMoves.has(row.index) ? "selected" : "proposed",
      })),
    ...scheduled,
  ];
  // Every trainer with a line on the calendars, so each colour can be matched to a name.
  const plannedTrainers = new Set([
    ...proposals.filter((row) => row.status?.status !== "accepted").map((row) => row.values.trainer),
    ...moves.filter((row) => row.status?.status !== "accepted").map((row) => row.trainerId),
  ]);
  const legend = trainers
    .filter((option) => plannedTrainers.has(Number(option.value)))
    .map((option) => ({ name: option.label, color: option.color }));

  /** Shows a calendar line's row: clears a filter that hides it, then scrolls to it. */
  const showRow = (key: string) => {
    const row = proposals.find((proposal) => `p${proposal.index}` === key);
    if (row && trainerFilter && String(row.values.trainer) !== trainerFilter) setTrainerFilter("");
    setShownRow({ key });
  };

  useEffect(() => {
    if (!shownRow) return;
    const row = document.getElementById(`planner-row-${shownRow.key}`);
    row?.scrollIntoView({ behavior: "smooth", block: "center" });
    row?.querySelector("input")?.focus({ preventScroll: true });
  }, [shownRow]);

  const accept = async () => {
    setBusy(true);
    setError("");
    const response = await fetch("/api/globals/training-plan/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ proposals: [...pickedProposals], moves: [...pickedMoves] }),
    }).catch(() => null);
    setBusy(false);
    if (!response) return setError("The server could not be reached. Try again.");
    if (!response.ok) return setError(await errorOf(response, "The selection could not be saved. Try again."));
    setPickedProposals(new Set());
    setPickedMoves(new Set());
    router.refresh();
  };

  /** Removes the current plan; sessions already accepted stay in the schedule. */
  const clear = async () => {
    if (!window.confirm("Clear the proposed sessions? Sessions you already accepted stay in the schedule.")) return;
    setBusy(true);
    setError("");
    const response = await fetch("/api/globals/training-plan/clear", { method: "POST", credentials: "include" }).catch(() => null);
    setBusy(false);
    if (!response) return setError("The server could not be reached. Try again.");
    if (!response.ok) return setError(await errorOf(response, "The proposed sessions could not be cleared. Try again."));
    router.refresh();
  };

  return (
    <>
      <TrainingPlannerCalendars months={months} from={from} to={to} marks={marks} legend={legend} onShow={showRow} />

      {moves.length > 0 && (
        <section aria-labelledby="planner-moves-title">
          <h3 id="planner-moves-title">Moves of existing sessions</h3>
          <p>Each move frees a trainer for a ship that could not be trained otherwise. Tell the trainer when you accept one.</p>
          <div className="training-report__table">
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    <input
                      type="checkbox"
                      aria-label="Tick all moves"
                      checked={openMoves.length > 0 && openMoves.every((index) => pickedMoves.has(index))}
                      onChange={(event) => setPickedMoves(new Set(event.target.checked ? openMoves : []))}
                    />
                  </th>
                  <th scope="col">Ship</th>
                  <th scope="col">Now</th>
                  <th scope="col">Move to</th>
                  <th scope="col">Why</th>
                </tr>
              </thead>
              <tbody>
                {moves.map((row) => (
                  <tr
                    key={row.index}
                    id={`planner-row-m${row.index}`}
                    className={pickedMoves.has(row.index) ? "is-selected" : undefined}
                    style={{ "--row-color": colorOf(row.trainerId) } as CSSProperties}
                  >
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Accept move of ${row.ship}`}
                        disabled={row.status?.status === "accepted"}
                        checked={pickedMoves.has(row.index)}
                        onChange={() => setPickedMoves((set) => toggle(set, row.index))}
                      />
                    </td>
                    <td>{row.ship}</td>
                    <td>{row.from}</td>
                    <td>{row.to}</td>
                    <td className="is-reason">
                      {row.reason} <Status status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section aria-labelledby="planner-proposals-title">
        <div className="training-planner__table-header">
          <h3 id="planner-proposals-title">Proposed sessions</h3>
          <div className="training-planner__actions">
            {proposals.length > 0 && (
              <div className="training-planner__filter">
                <label htmlFor="planner-filter-trainer" className="sr-only">
                  Trainer
                </label>
                <ReactSelect
                  inputId="planner-filter-trainer"
                  {...colorDotProps}
                  isSearchable
                  options={filterOptions}
                  value={filterOptions.find((option) => option.value === trainerFilter)}
                  onChange={(option) => setTrainerFilter(Array.isArray(option) ? "" : String(option?.value ?? ""))}
                />
              </div>
            )}
            <Button type="button" buttonStyle="primary" disabled={busy || count === 0} onClick={accept}>
              {busy ? "Saving…" : `Accept selected (${count})`}
            </Button>
            <Button type="button" buttonStyle="secondary" disabled={busy} onClick={clear}>
              Clear proposed sessions
            </Button>
          </div>
        </div>
        {moves.length > 0 && (
          <p className="training-form__check">Ticked moves are applied first, then ticked sessions are added. Each is checked for conflicts again.</p>
        )}
        {hidden > 0 && (
          <p className="training-form__check">
            {hidden} ticked {hidden === 1 ? "session is" : "sessions are"} hidden by the trainer filter.{" "}
            <button type="button" className="training-planner__link-button" onClick={() => setTrainerFilter("")}>
              Show all trainers
            </button>
          </p>
        )}
        {error && (
          <div className="training-form__error" role="alert">
            <p>{error}</p>
          </div>
        )}
        {proposals.length === 0 ? (
          <p>No sessions could be proposed. See the ships not planned below.</p>
        ) : (
          <div className="training-report__table">
            <table>
              <thead>
                <tr>
                  <th scope="col">
                    <input
                      type="checkbox"
                      aria-label="Tick all sessions"
                      checked={open(shown).length > 0 && open(shown).every((index) => pickedProposals.has(index))}
                      onChange={(event) =>
                        setPickedProposals((set) => {
                          const next = new Set(set);
                          for (const index of open(shown)) {
                            if (event.target.checked) next.add(index);
                            else next.delete(index);
                          }
                          return next;
                        })
                      }
                    />
                  </th>
                  <th scope="col">Ship</th>
                  <th scope="col">Embarkation port</th>
                  <th scope="col">When</th>
                  <th scope="col">Trainer</th>
                  <th scope="col">Travel</th>
                  <th scope="col" className="is-number">
                    Cost
                  </th>
                  <th scope="col">Why</th>
                  <th scope="col">
                    <span className="sr-only">Change</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <Fragment key={row.index}>
                  <tr
                    id={`planner-row-p${row.index}`}
                    className={[pickedProposals.has(row.index) && "is-selected", row.status?.status === "accepted" && "is-accepted"]
                      .filter(Boolean)
                      .join(" ") || undefined}
                    style={{ "--row-color": colorOf(row.values.trainer) } as CSSProperties}
                  >
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Accept session for ${row.ship}`}
                        disabled={row.status?.status === "accepted"}
                        checked={pickedProposals.has(row.index)}
                        onChange={() => setPickedProposals((set) => toggle(set, row.index))}
                      />
                    </td>
                    <td>{row.ship}</td>
                    <td>{row.port}</td>
                    <td>
                      <span className={`training-report__type training-type--${row.values.type}`}>{row.when}</span>
                    </td>
                    <td>{row.trainer}</td>
                    <td className={row.travel === "None" ? "is-muted" : undefined}>{row.travel}</td>
                    <td className="is-number">{costOf(row)}</td>
                    <td className="is-reason">
                      {row.reason} <Status status={row.status} />
                    </td>
                    <td>
                      {row.status?.status !== "accepted" && (
                        <button
                          type="button"
                          className="training-planner__edit-button"
                          aria-expanded={editing === row.index}
                          aria-label={`Edit session for ${row.ship}`}
                          onClick={() => setEditing(editing === row.index ? null : row.index)}
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                  {editing === row.index && (
                    <tr>
                      <td colSpan={9}>
                        <TrainingPlannerEdit
                          index={row.index}
                          ship={row.ship}
                          values={row.values}
                          cost={costOf(row)}
                          cruises={cruises[row.shipName] ?? []}
                          trainers={plannable}
                          onClose={() => setEditing(null)}
                        />
                      </td>
                    </tr>
                  )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
