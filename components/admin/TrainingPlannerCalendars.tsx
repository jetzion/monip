import type { CSSProperties } from "react";

import { monthGrid, monthTitle } from "@/lib/training/calendar";
import { marksOnDays, type CalendarMark } from "@/lib/training/planner/mini-calendar";

import { TrainingPlannerPanel } from "./TrainingPlannerPanel";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
/** Lines drawn under a day; more are counted as "+N". */
const MAX_LINES = 3;

type Props = {
  months: string[];
  /** The plan's first and last day; other days are dimmed. */
  from: string;
  to: string;
  marks: CalendarMark[];
  /** Shows the table row of a proposal or move mark. */
  onShow: (key: string) => void;
  /** Trainers with proposed sessions or moves, for the key. */
  legend: { name: string; color: string }[];
};

function Line({ mark, onShow }: { mark: CalendarMark; onShow: Props["onShow"] }) {
  const className = `training-mini__line is-${mark.kind}`;
  const style = { "--line-color": mark.color } as CSSProperties;
  if (mark.kind === "scheduled") return <span className={className} style={style} title={mark.label} />;
  return <button type="button" className={className} style={style} title={mark.label} aria-label={mark.label} onClick={() => onShow(mark.key)} />;
}

function Month({ month, from, to, marks, onShow }: Omit<Props, "months" | "legend"> & { month: string }) {
  const days = monthGrid(month);
  const byDay = marksOnDays(marks, days);
  return (
    <div className="training-mini__month">
      <h4>{monthTitle(month)}</h4>
      <div className="training-mini__grid">
        {WEEKDAYS.map((day, index) => (
          <span key={index} className="training-mini__weekday" aria-hidden="true">
            {day}
          </span>
        ))}
        {days.map((day) => {
          const inMonth = day.startsWith(month);
          const onDay = inMonth ? byDay.get(day)! : [];
          const extra = onDay.length - MAX_LINES;
          const classes = ["training-mini__day", !inMonth && "is-outside", (day < from || day > to) && "is-out-of-range"];
          return (
            <div key={day} className={classes.filter(Boolean).join(" ")}>
              <span className="training-mini__date">{Number(day.slice(8, 10))}</span>
              <span className="training-mini__lines">
                {onDay.slice(0, MAX_LINES).map((mark) => (
                  <Line key={mark.key} mark={mark} onShow={onShow} />
                ))}
              </span>
              {extra > 0 && (
                <span className="training-mini__more" title={onDay.slice(MAX_LINES).map((mark) => mark.label).join("\n")}>
                  +{extra}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * One small calendar per month of the plan. Ticked sessions are lines in the trainer's
 * colour, unticked ones faint, and sessions already scheduled grey. Clicking a line shows its row.
 */
export function TrainingPlannerCalendars({ months, legend, ...rest }: Props) {
  return (
    <TrainingPlannerPanel id="planner-calendar" title="Calendar view" className="training-mini">
      <div className="training-mini__months">
        {months.map((month) => (
          <Month key={month} month={month} {...rest} />
        ))}
      </div>
      <ul className="training-mini__legend">
        {legend.map((entry) => (
          <li key={entry.name}>
            <span className="training-mini__swatch" style={{ background: entry.color }} aria-hidden="true" />
            {entry.name}
          </li>
        ))}
        <li>
          <span className="training-mini__swatch is-proposed" aria-hidden="true" />
          Not ticked (thin line)
        </li>
        <li>
          <span className="training-mini__swatch is-scheduled" aria-hidden="true" />
          Already scheduled
        </li>
      </ul>
    </TrainingPlannerPanel>
  );
}
