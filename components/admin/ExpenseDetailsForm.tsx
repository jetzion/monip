"use client";

import { Button } from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { createReport, messageOf, updateReport } from "@/lib/expenses/client";
import type { SessionOption } from "@/lib/expenses/sessions";

export type DetailsForm = {
  period: "trip" | "month";
  tripFrom: string;
  tripTo: string;
  month: string;
  purpose: string;
  notes: string;
  sessions: number[];
};

type Props = {
  /** Missing for a new report. */
  reportId?: number;
  initial: DetailsForm;
  sessions: SessionOption[];
  /** People an admin can start a report for; the admin comes first. */
  claimants?: { id: number; name: string }[];
  reportsPath: string;
  onDone?: () => void;
};

/** What the report is for: a trip or a month, its purpose, and the training sessions it covers. */
export function ExpenseDetailsForm({ reportId, initial, sessions, claimants = [], reportsPath, onDone }: Props) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [claimant, setClaimant] = useState(claimants[0]?.id);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (changes: Partial<DetailsForm>) => setForm((current) => ({ ...current, ...changes }));
  const forSomeoneElse = claimant !== claimants[0]?.id;

  /** Choosing sessions fills the trip's dates and purpose from them, unless already typed. */
  const toggleSession = (id: number) => {
    const chosen = form.sessions.includes(id) ? form.sessions.filter((other) => other !== id) : [...form.sessions, id];
    const covered = sessions.filter((session) => chosen.includes(session.id) && session.from);
    const from = covered.map((session) => session.from).sort()[0];
    const to = covered.map((session) => session.to || session.from).sort().at(-1);
    const purpose = covered.map((session) => session.title).join("; ").slice(0, 200);
    set({ sessions: chosen, tripFrom: form.tripFrom || from || "", tripTo: form.tripTo || to || "", purpose: form.purpose || purpose });
  };

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const isTrip = form.period === "trip";
    const data = {
      period: form.period,
      tripFrom: isTrip ? form.tripFrom || null : null,
      tripTo: isTrip ? form.tripTo || null : null,
      month: isTrip ? null : form.month || null,
      purpose: form.purpose.trim() || null,
      notes: form.notes.trim() || null,
      sessions: isTrip && !forSomeoneElse ? form.sessions : [],
    };
    try {
      if (reportId) {
        await updateReport(reportId, data);
        router.refresh();
        onDone?.();
        setSaving(false);
      } else {
        router.push(`${reportsPath}/${await createReport({ ...data, claimant })}`);
      }
    } catch (failure) {
      setError(messageOf(failure));
      setSaving(false);
    }
  }

  return (
    <form className="training-form expense-form expense-form--editing" onSubmit={(event) => void save(event)} aria-label="Report details">
      <div className="training-form__fields">
        {claimants.length > 1 && (
          <div className="training-form__field">
            <label htmlFor="expense-claimant">For</label>
            <select id="expense-claimant" className="training-form__time" value={claimant} onChange={(event) => setClaimant(Number(event.target.value))}>
              {claimants.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="training-form__field">
          <label htmlFor="expense-period">Covers</label>
          <select
            id="expense-period"
            className="training-form__time"
            value={form.period}
            onChange={(event) => set({ period: event.target.value as DetailsForm["period"] })}
          >
            <option value="trip">A trip</option>
            <option value="month">A month (phone, internet, software)</option>
          </select>
        </div>
        {form.period === "trip" ? (
          <>
            <div className="training-form__field">
              <label htmlFor="expense-from">From</label>
              <input id="expense-from" type="date" className="training-form__time" value={form.tripFrom} onChange={(event) => set({ tripFrom: event.target.value })} />
            </div>
            <div className="training-form__field">
              <label htmlFor="expense-to">To</label>
              <input
                id="expense-to"
                type="date"
                className="training-form__time"
                min={form.tripFrom || undefined}
                value={form.tripTo}
                onChange={(event) => set({ tripTo: event.target.value })}
              />
            </div>
          </>
        ) : (
          <div className="training-form__field">
            <label htmlFor="expense-month">Month</label>
            <input
              id="expense-month"
              type="month"
              className="training-form__time"
              placeholder="2027-01"
              value={form.month}
              onChange={(event) => set({ month: event.target.value })}
            />
          </div>
        )}
        <div className="training-form__field expense-form__wide">
          <label htmlFor="expense-purpose">Purpose</label>
          <input
            id="expense-purpose"
            type="text"
            className="training-form__time"
            maxLength={200}
            placeholder="For example Onboarding in Miami"
            value={form.purpose}
            onChange={(event) => set({ purpose: event.target.value })}
          />
        </div>
        {form.period === "trip" && !forSomeoneElse && sessions.length > 0 && (
          <fieldset className="expense-form__sessions expense-form__wide">
            <legend>Training sessions on this trip (optional)</legend>
            {sessions.map((session) => (
              <label key={session.id}>
                <input type="checkbox" checked={form.sessions.includes(session.id)} onChange={() => toggleSession(session.id)} /> {session.label}
              </label>
            ))}
          </fieldset>
        )}
        <div className="training-form__field expense-form__wide">
          <label htmlFor="expense-notes">Notes to the approver (optional)</label>
          <textarea id="expense-notes" className="training-form__time" rows={3} maxLength={2000} value={form.notes} onChange={(event) => set({ notes: event.target.value })} />
        </div>
      </div>
      {error && (
        <p role="alert" className="training-form__error">
          {error}
        </p>
      )}
      <div className="training-form__submit">
        <Button type="submit" buttonStyle="primary" disabled={saving}>
          {saving ? "Saving…" : reportId ? "Save details" : "Start report"}
        </Button>
        {onDone && (
          <Button type="button" buttonStyle="secondary" disabled={saving} onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
