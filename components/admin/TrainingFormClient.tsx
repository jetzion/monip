"use client";

import { Button, DatePicker, ReactSelect, usePreferences } from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  changeChoice,
  cruiseDatesLabel,
  cruiseDatesUrl,
  daySailingCombos,
  PICK_ORDERS,
  pickFields,
  noChoice,
  optionsFor,
  sailingsOnDayUrl,
  typesFor,
  type CruiseChoice,
  type CruiseCombo,
  type PickOrder,
} from "@/lib/training/cruise-choice";
import {
  checkForm,
  emptyForm,
  errorMessages,
  formTravel,
  sessionBody,
  travelChoice,
  travelProblem,
  type CruiseOption,
  type FormState,
} from "@/lib/training/form";
import { estimateLines, withOverrides, type TravelRates } from "@/lib/training/estimate";
import { DURATIONS, TRAINING_TYPES } from "@/lib/training/schedule";
import { comboMatchesTimes, matchesTimes, TIMES_FILTER_KEY, TIMES_FILTERS, type TimesFilter } from "@/lib/training/times-filter";

import { colorDotProps } from "./ColorDotLabel";
import { lookUpTripPrices, TrainingEstimate } from "./TrainingEstimate";
import { TrainingTravelFields } from "./TrainingTravelFields";

type Option = { label: string; value: string };

type Status = { kind: "idle" } | { kind: "saving" } | { kind: "saved"; text: string } | { kind: "failed"; messages: string[] };

/** "Online training" as "Online": the Training type legend already says "training". */
const shortTypeLabel = (label: string) => label.replace(/ training$/, "");

const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const durationOptions: Option[] = DURATIONS.map((hours) => ({ label: `${hours} hours`, value: hours }));

type Props = {
  trainers: Option[];
  /** Home base port of each trainer (by id), for travel. */
  homeBases: Record<string, string | null>;
  portZones: Record<string, string>;
  /** Default and per-port travel rates, for the estimate. */
  rates: TravelRates;
  combos: CruiseCombo[];
  today: string;
  /** The user's saved "Only show cruises with:" choice. */
  timesFilter: TimesFilter;
};

/**
 * The Training Schedule's "Add to Calendar" form. A cruise is chosen by cruise
 * line, ship, port, and dates; the server works out the session times and
 * checks conflicts.
 */
export function TrainingFormClient({ trainers, homeBases, portZones, rates, combos, today, timesFilter }: Props) {
  const router = useRouter();
  const { setPreference } = usePreferences();
  const [form, setForm] = useState<FormState>(() => emptyForm(browserZone()));
  const [formKey, setFormKey] = useState(0);
  // "Only show cruises with:" narrows the cruises offered; remounting the picker starts the cruise again.
  const [times, setTimes] = useState<TimesFilter>(timesFilter);
  const [pickerKey, setPickerKey] = useState(0);
  const shownCombos = useMemo(() => combos.filter((combo) => comboMatchesTimes(combo, times)), [combos, times]);
  /** Saves the choice; a picked cruise that still qualifies stays, otherwise the cruise is chosen again. */
  const changeTimes = (next: TimesFilter) => {
    setTimes(next);
    void setPreference<TimesFilter>(TIMES_FILTER_KEY, next);
    if (form.cruise && matchesTimes(form.cruise, next)) return;
    set({ cruise: null, endDate: "" });
    setPickerKey((key) => key + 1);
  };
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const scheduledOnCruise = useScheduledOnCruise(form.cruise?.id ?? null);
  // By Cruise/Ship (default) or By port only reorders the cruise dropdowns; By date starts from the cruise's start date.
  const [order, setOrder] = useState<PickOrder>("ship");
  const types = TRAINING_TYPES.filter((type) => typesFor(order).includes(type.value));
  /** Switching to or from By date starts the cruise again, and By date has no Onboarding training. */
  const changeOrder = (next: PickOrder) => {
    if ((next === "date") !== (order === "date")) {
      set({ cruise: null, endDate: "", ...(form.type && !typesFor(next).includes(form.type) ? { type: "" } : {}) });
    }
    setOrder(next);
  };
  // Counts estimate requests; a change to the form makes an answer still on its way stale.
  const lookupRef = useRef(0);
  // A session change suggests the travel again; any change needs a new estimate.
  const set = (changes: Partial<FormState>) => {
    lookupRef.current += 1;
    setForm((current) => ({ ...current, travelWanted: false, ...changes, travel: {}, estimate: null }));
  };
  const setTravel = (changes: FormState["travel"]) => {
    lookupRef.current += 1;
    setForm((current) => ({ ...current, travel: { ...current.travel, ...changes }, estimate: null }));
  };
  const changeEstimate = (changes: Partial<NonNullable<FormState["estimate"]>>) =>
    setForm((current) => (current.estimate ? { ...current, estimate: { ...current.estimate, ...changes } } : current));

  const homeBase = homeBases[form.trainer] ?? null;
  const choice = travelChoice(form, portZones, homeBase);
  const travel = formTravel(form, portZones, homeBase);
  const port = form.cruise?.startPort ?? null;
  // An onboarding cruise ending at another port: the trainer flies home from there.
  const endsElsewhere = form.type === "onboarding" && form.cruise?.endPort && form.cruise.endPort !== port ? form.cruise.endPort : null;
  const lines = travel ? withOverrides(estimateLines(travel, port, rates, form.estimate?.found), form.estimate?.overrides ?? {}) : null;

  /** Looks up the trip's prices online; the estimate falls back to the rates if that fails. */
  const estimate = async () => {
    if (!travel || !port) return;
    const request = ++lookupRef.current;
    setForm((current) => ({ ...current, estimate: { lookup: "loading", found: {}, overrides: {}, acknowledged: false } }));
    const result = await lookUpTripPrices(travel, port);
    if (lookupRef.current === request) changeEstimate(result);
  };
  const check = checkForm(form, portZones, homeBase);
  const zoneOptions = useMemo(() => Intl.supportedValuesOf("timeZone").map((zone) => ({ label: zone, value: zone })), []);

  const submit = async () => {
    setStatus({ kind: "saving" });
    const response = await fetch("/api/training-sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sessionBody(form, travel, lines)),
    }).catch(() => null);
    const body = await response?.json().catch(() => null);
    if (!response?.ok) {
      setStatus({ kind: "failed", messages: errorMessages(body) });
      return;
    }
    setStatus({ kind: "saved", text: `Added to the calendar: ${check.ready ? check.summary : ""} on ${form.cruise?.ship}.` });
    setForm(emptyForm(form.timeZone));
    setFormKey((key) => key + 1);
    router.refresh();
  };

  return (
    <section className="training-form" aria-labelledby="training-form-title">
      <div className="training-form__header">
        <h2 id="training-form-title">
          Schedule training{" "}
          <span className="training-form__hint">{order === "date" ? "(select the Cruise date first)" : "(select Cruise line or Port first)"}</span>
        </h2>
        <fieldset className="training-form__times">
          <legend>Only show cruises with:</legend>
          {TIMES_FILTERS.map((option) => (
            <label key={option.value}>
              <input
                type="radio"
                name="training-times"
                value={option.value}
                checked={times === option.value}
                onChange={() => changeTimes(option.value)}
              />
              {option.label}
            </label>
          ))}
        </fieldset>
      </div>

      {/* Named for screen readers only; no visible label beside the buttons. */}
      <fieldset className="training-form__order" aria-label="Choose the cruise">
        {PICK_ORDERS.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name="training-order"
              value={option.value}
              checked={order === option.value}
              onChange={() => changeOrder(option.value)}
            />
            {option.label}
          </label>
        ))}
      </fieldset>

      <div className="training-form__fields" key={formKey}>
        {order === "date" ? (
          <DayCruisePicker
            key={pickerKey}
            combos={combos}
            times={times}
            today={today}
            onChange={(cruise) => set({ cruise, endDate: "" })}
          />
        ) : (
          <CruisePicker
            key={pickerKey}
            combos={shownCombos}
            times={times}
            today={today}
            order={order}
            cruise={form.cruise}
            onChange={(cruise) => set({ cruise, endDate: "" })}
          />
        )}

        <div className="training-form__field">
          <label htmlFor="training-trainer">Trainer</label>
          <ReactSelect
            inputId="training-trainer"
            {...colorDotProps}
            isSearchable
            placeholder="Choose a trainer"
            options={trainers}
            value={trainers.find((trainer) => trainer.value === form.trainer)}
            noOptionsMessage={() => "No trainers yet. Add one under Trainers."}
            onChange={(option) => set({ trainer: Array.isArray(option) ? "" : String(option?.value ?? "") })}
          />
        </div>

        <fieldset className="training-form__types">
          <legend>Training type</legend>
          {types.map((type) => (
            <label key={type.value} className={`training-form__type training-type--${type.value}`}>
              <input
                type="radio"
                name="training-type"
                value={type.value}
                checked={form.type === type.value}
                onChange={() => set({ type: type.value })}
              />
              {/* The calendar icon and a dash, drawn by CSS so the label text stays the type name. */}
              <span className="training-form__type-icon" aria-hidden="true">
                <span />
              </span>
              {shortTypeLabel(type.label)}
            </label>
          ))}
        </fieldset>

        {form.type === "online" && (
          <>
            <div className="training-form__field">
              <label htmlFor="training-date">Date</label>
              <DatePicker
                overrides={{ id: "training-date" }}
                pickerAppearance="dayOnly"
                displayFormat="d MMM yyyy"
                placeholder="Choose a date"
                value={form.date ? `${form.date}T12:00:00.000Z` : undefined}
                onChange={(date) => set({ date: date ? date.toISOString().slice(0, 10) : "" })}
              />
            </div>
            <div className="training-form__field">
              <label htmlFor="training-start">Start time</label>
              <input
                id="training-start"
                type="time"
                className="training-form__time"
                value={form.startTime}
                onChange={(event) => set({ startTime: event.target.value })}
              />
            </div>
            <div className="training-form__field">
              <label htmlFor="training-zone">Time zone</label>
              <ReactSelect
                inputId="training-zone"
                isSearchable
                options={zoneOptions}
                value={zoneOptions.find((zone) => zone.value === form.timeZone)}
                onChange={(option) => set({ timeZone: Array.isArray(option) ? "" : String(option?.value ?? "") })}
              />
            </div>
            <div className="training-form__field">
              <label htmlFor="training-duration">Duration</label>
              <ReactSelect
                inputId="training-duration"
                placeholder="Choose"
                options={durationOptions}
                value={durationOptions.find((duration) => duration.value === form.durationHours)}
                onChange={(option) => set({ durationHours: Array.isArray(option) ? "" : String(option?.value ?? "") })}
              />
            </div>
          </>
        )}

        {form.type === "onboarding" && form.cruise && (
          <div className="training-form__field">
            <label htmlFor="training-end">End date</label>
            <DatePicker
              overrides={{ id: "training-end" }}
              pickerAppearance="dayOnly"
              displayFormat="d MMM yyyy"
              placeholder="Cruise's end date"
              value={form.endDate ? `${form.endDate}T12:00:00.000Z` : (form.cruise.endDate ?? undefined)}
              onChange={(date) => set({ endDate: date ? date.toISOString().slice(0, 10) : "" })}
            />
          </div>
        )}

        {choice === "optional" && (
          <label className="training-travel__choice training-travel__wanted">
            <input
              type="checkbox"
              checked={form.travelWanted}
              onChange={(event) => set({ travelWanted: event.target.checked })}
            />{" "}
            Travel needed (the trainer is based at this port)
          </label>
        )}

        {travel && <TrainingTravelFields travel={travel} onChange={setTravel} endPort={endsElsewhere} />}

        {/* No estimate until the trip is complete, such as the hotel and car dates chosen. */}
        {travel && lines && !travelProblem(form, portZones, homeBase) && (
          <div className="training-estimate__wrap">
            <Button buttonStyle="secondary" size="medium" disabled={form.estimate?.lookup === "loading"} onClick={() => void estimate()}>
              Estimate cost
            </Button>
            {form.estimate && (
              <TrainingEstimate
                state={form.estimate}
                lines={lines}
                onAmount={(item, amount) => changeEstimate({ overrides: { ...form.estimate?.overrides, [item]: amount }, acknowledged: false })}
                onAcknowledge={(acknowledged) => changeEstimate({ acknowledged })}
              />
            )}
          </div>
        )}
      </div>

      <div className="training-form__submit">
        <Button buttonStyle="primary" size="medium" disabled={!check.ready || status.kind === "saving"} onClick={() => void submit()}>
          Add to Calendar
        </Button>
        <p className="training-form__check">{check.ready ? check.summary : check.reason}</p>
        {scheduledOnCruise.length > 0 && (
          <p className="training-form__warning">
            Already scheduled on this cruise: {scheduledOnCruise.join("; ")}. Trainers cannot add the same training type
            for another trainer.
          </p>
        )}
      </div>

      <div role="status" className="training-form__saved">
        {status.kind === "saved" && status.text}
      </div>
      {status.kind === "failed" && (
        <div role="alert" className="training-form__error">
          {status.messages.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </div>
      )}
    </section>
  );
}

const toOptions = (values: string[]): Option[] => values.map((value) => ({ label: value, value }));

const labels = { cruiseLine: "Cruise line", ship: "Ship", port: "Port" } as const;

const selectedValue = (option: unknown) => (Array.isArray(option) ? "" : String((option as Option | null)?.value ?? ""));

type PickerProps = {
  /** Combinations already narrowed by the times filter. */
  combos: CruiseCombo[];
  times: TimesFilter;
  today: string;
  order: PickOrder;
  cruise: CruiseOption | null;
  onChange: (cruise: CruiseOption | null) => void;
};

/**
 * Cruise line, Ship, Port (or Port first, By port), and Cruise dates dropdowns.
 * The first three can be filled in any order, and each lists only what fits the others. Cruise dates
 * lists the ship's upcoming sailings from the port that pass the times filter, loaded through the REST API.
 */
function CruisePicker({ combos, times, today, order, cruise, onChange }: PickerProps) {
  const [choice, setChoice] = useState<CruiseChoice>(noChoice);
  const [sailings, setSailings] = useState<CruiseOption[]>([]);
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);

  const loadSailings = async (next: CruiseChoice) => {
    request.current?.abort();
    if (!next.ship || !next.port) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    const response = await fetch(cruiseDatesUrl(next, today), { signal: controller.signal }).catch(() => null);
    const body = await response?.json().catch(() => null);
    if (controller.signal.aborted) return;
    setSailings(response?.ok ? (body.docs as CruiseOption[]) : []);
    setLoading(false);
  };

  const change = (field: keyof CruiseChoice, value: string) => {
    const next = changeChoice(combos, choice, field, value, order);
    setChoice(next);
    setSailings([]);
    setLoading(false);
    onChange(null);
    void loadSailings(next);
  };

  const dropdowns = pickFields(order).map((field) => ({ field, label: labels[field], options: toOptions(optionsFor(combos, choice, field)) }));
  const dateOptions = sailings
    .filter((sailing) => matchesTimes(sailing, times))
    .map((sailing) => ({ label: cruiseDatesLabel(sailing), value: String(sailing.id) }));
  const ready = Boolean(choice.ship && choice.port);

  return (
    <>
      {dropdowns.map(({ field, label, options }) => (
        <div className="training-form__field" key={field}>
          <label htmlFor={`training-${field}`}>{label}</label>
          {/* react-select keeps its own selection when value is cleared; remount so it shows the choice. */}
          <ReactSelect
            key={choice[field]}
            inputId={`training-${field}`}
            isSearchable
            isClearable
            placeholder="Choose"
            options={options}
            value={options.find((option) => option.value === choice[field])}
            onChange={(option) => change(field, selectedValue(option))}
          />
        </div>
      ))}
      <div className="training-form__field">
        <label htmlFor="training-dates">Cruise dates</label>
        <ReactSelect
          key={`${choice.ship}|${choice.port}|${cruise?.id ?? ""}`}
          inputId="training-dates"
          isSearchable
          isClearable
          disabled={!ready}
          isLoading={loading}
          placeholder="Choose"
          options={dateOptions}
          value={cruise ? { label: cruiseDatesLabel(cruise), value: String(cruise.id) } : undefined}
          noOptionsMessage={() => "No upcoming sailings."}
          onChange={(option) => onChange(sailings.find((sailing) => String(sailing.id) === selectedValue(option)) ?? null)}
        />
      </div>
    </>
  );
}

type DayPickerProps = {
  /** Preferred combinations, not narrowed by the times filter (each sailing is checked itself). */
  combos: CruiseCombo[];
  times: TimesFilter;
  today: string;
  onChange: (cruise: CruiseOption | null) => void;
};

/**
 * By date: Cruise date, then Cruise line, Ship, and Port dropdowns listing only
 * the sailings starting that day that pass the times filter. The cruise is
 * chosen once all three fit one sailing.
 */
function DayCruisePicker({ combos, times, today, onChange }: DayPickerProps) {
  const [day, setDay] = useState("");
  const [sailings, setSailings] = useState<ReturnType<typeof daySailingCombos>>([]);
  const [loading, setLoading] = useState(false);
  const [choice, setChoice] = useState<CruiseChoice>(noChoice);
  const request = useRef<AbortController | null>(null);

  const changeDay = async (next: string) => {
    request.current?.abort();
    setDay(next);
    setSailings([]);
    setChoice(noChoice);
    onChange(null);
    if (!next) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    const response = await fetch(sailingsOnDayUrl(next), { signal: controller.signal }).catch(() => null);
    const body = await response?.json().catch(() => null);
    if (controller.signal.aborted) return;
    setSailings(response?.ok ? daySailingCombos(body.docs as CruiseOption[], combos) : []);
    setLoading(false);
  };

  const shown = sailings.filter(({ sailing }) => matchesTimes(sailing, times));
  const dayCombos = shown.map(({ combo }) => combo);
  const change = (field: keyof CruiseChoice, value: string) => {
    const next = changeChoice(dayCombos, choice, field, value, "date");
    setChoice(next);
    const match = shown.find(({ combo }) => combo.cruiseLine === next.cruiseLine && combo.ship === next.ship && combo.port === next.port);
    onChange(match?.sailing ?? null);
  };

  return (
    <>
      <div className="training-form__field">
        <label htmlFor="training-cruise-date">Cruise date</label>
        <DatePicker
          overrides={{ id: "training-cruise-date", minDate: new Date(`${today}T00:00:00`) }}
          pickerAppearance="dayOnly"
          displayFormat="d MMM yyyy"
          placeholder="Choose a date"
          value={day ? `${day}T12:00:00.000Z` : undefined}
          onChange={(date) => void changeDay(date ? date.toISOString().slice(0, 10) : "")}
        />
      </div>
      {pickFields("date").map((field) => {
        const options = toOptions(optionsFor(dayCombos, choice, field));
        return (
          <div className="training-form__field" key={field}>
            <label htmlFor={`training-${field}`}>{labels[field]}</label>
            <ReactSelect
              key={`${day}|${choice[field]}`}
              inputId={`training-${field}`}
              isSearchable
              isClearable
              disabled={!day}
              isLoading={loading}
              placeholder="Choose"
              options={options}
              value={options.find((option) => option.value === choice[field])}
              noOptionsMessage={() => "No sailings start on this date."}
              onChange={(option) => change(field, selectedValue(option))}
            />
          </div>
        );
      })}
    </>
  );
}

/** Titles of the sessions already scheduled (not canceled) on the chosen cruise, so planners avoid doubling up. */
function useScheduledOnCruise(cruiseId: number | null): string[] {
  const [titles, setTitles] = useState<{ cruiseId: number; titles: string[] } | null>(null);
  useEffect(() => {
    if (cruiseId === null) return;
    const controller = new AbortController();
    const query = `where[cruise][equals]=${cruiseId}&where[canceled][not_equals]=true&depth=0&limit=20&select[title]=true`;
    fetch(`/api/training-sessions?${query}`, { credentials: "include", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : { docs: [] }))
      .then((result: { docs: { title?: string | null }[] }) => setTitles({ cruiseId, titles: result.docs.map((doc) => doc.title ?? "Training session") }))
      .catch(() => undefined);
    return () => {
      controller.abort();
    };
  }, [cruiseId]);
  return cruiseId !== null && titles?.cruiseId === cruiseId ? titles.titles : [];
}
