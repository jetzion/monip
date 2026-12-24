import { DefaultTemplate } from "@payloadcms/next/templates";
import { Gutter } from "@payloadcms/ui";
import type { AdminViewServerProps } from "payload";

import { TRAINING_ROLES } from "@/access/roles";
import { initialsOf, initialsStyle, trainerColor } from "@/lib/admin/initials";
import { monthOptions, readReportParams, reportQuery, totalsLabel, totalsStats, type ReportGroup, type ReportTotals } from "@/lib/training/report";
import { loadReport, reportTrainers } from "@/lib/training/report-data";
import { trainerOption } from "@/lib/training/trainer-options";

import { TrainingNav } from "./TrainingNav";
import { TrainingReportFilters } from "./TrainingReportFilters";

const GROUP_OPTIONS = [
  { label: "Group by trainer", value: "trainer" },
  { label: "List by date", value: "date" },
];

function ReportTable({ group, showTrainer }: { group: ReportGroup; showTrainer: boolean }) {
  return (
    <div className="training-report__table">
      <table>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Time</th>
            <th scope="col">Time zone</th>
            <th scope="col">Training type</th>
            {showTrainer && <th scope="col">Trainer</th>}
            <th scope="col">Cruise line</th>
            <th scope="col">Ship</th>
            <th scope="col">Start port</th>
            <th scope="col">Cruise dates</th>
            <th scope="col" className="is-number">
              Travel cost
            </th>
          </tr>
        </thead>
        <tbody>
          {group.rows.map((row) => (
            <tr key={row.id} className={row.canceled ? "is-canceled" : undefined}>
              <td>{row.dates}</td>
              <td>{row.time}</td>
              <td>{row.timeZone}</td>
              <td>
                <span className={`training-report__type training-type--${row.typeValue}`}>{row.type}</span>
              </td>
              {showTrainer && <td>{row.trainer}</td>}
              <td>{row.cruiseLine}</td>
              <td>{row.ship}</td>
              <td>{row.startPort}</td>
              <td>{row.cruiseDates}</td>
              <td className="is-number">{row.cost}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The totals as figures: the whole report under its heading. */
function ReportStats({ totals }: { totals: ReportTotals }) {
  return (
    <dl className="training-report__stats">
      {totalsStats(totals).map((stat) => (
        <div key={stat.label}>
          <dt>{stat.label}</dt>
          <dd>{stat.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** "Ann Lee" to "AL": first and last word. */
const nameInitials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return initialsOf(words[0], words.length > 1 ? words[words.length - 1] : null);
};

/**
 * Training report at /admin/training-report: one trainer or all, for a range of
 * months, grouped by trainer or listed by date, with a PDF download. Admins and trainers only.
 */
export async function TrainingReportView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult;
  const { payload, user } = req;
  const template = { i18n: req.i18n, locale, params, payload, permissions, searchParams, user: user ?? undefined, visibleEntities };

  if (user?.collection !== "users" || !TRAINING_ROLES.includes(user.role ?? "")) {
    return (
      <DefaultTemplate {...template}>
        <Gutter>
          <h1>Training report</h1>
          <p>Only admins, trainers, and supervisors can see the training report.</p>
        </Gutter>
      </DefaultTemplate>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const chosen = readReportParams(searchParams, today);
  const raw = (key: string) => (typeof searchParams?.[key] === "string" ? (searchParams[key] as string) : "");
  const values = "error" in chosen ? { trainer: raw("trainer"), from: raw("from"), to: raw("to"), group: raw("group") || "trainer" } : chosen;
  const [trainers, report] = await Promise.all([reportTrainers(payload, user), "error" in chosen ? null : loadReport(payload, user, chosen)]);
  const colorById = new Map(trainers.map((trainer) => [trainer.id, trainer.color]));
  const months = monthOptions(today, [values.from, values.to]);
  const grouped = values.group !== "date";
  const hasRows = report?.groups.some((group) => group.rows.length);
  const pdfHref = "error" in chosen ? "" : `${payload.config.routes.api}/training-sessions/report?${reportQuery(chosen)}`;

  return (
    <DefaultTemplate {...template}>
      <div className="training-schedule training-report">
        <Gutter>
          <TrainingNav />
          <header className="training-schedule__header">
            <h1>Training report</h1>
            <p>Training sessions for one trainer or all trainers over a range of months. Times are in each session&apos;s own time zone.</p>
          </header>

          <TrainingReportFilters
            fields={[
              {
                key: "trainer",
                label: "Trainer",
                options: trainers.map(trainerOption),
                value: values.trainer ?? "",
                clearable: true,
              },
              { key: "from", label: "From", options: months, value: values.from },
              { key: "to", label: "To", options: months, value: values.to },
              { key: "group", label: "Layout", options: GROUP_OPTIONS, value: values.group },
            ]}
          />

          {"error" in chosen && (
            <p className="training-report__error" role="alert">
              {chosen.error}
            </p>
          )}

          {report && (
            <section className="training-report__body" aria-labelledby="training-report-title">
              <div className="training-report__heading">
                <div>
                  <h2 id="training-report-title">{report.title}</h2>
                  <p>{report.range}</p>
                </div>
                <a
                  className="btn btn--style-primary btn--size-medium"
                  href={pdfHref}
                  download
                >
                  Download PDF
                </a>
              </div>
              {!hasRows && <p className="training-report__empty">No training sessions in these months. Try other months or another trainer.</p>}
              {hasRows && <ReportStats totals={report.totals} />}
              {hasRows &&
                report.groups.map((group) => (
                  <div className="training-report__group" key={group.heading ?? "all"}>
                    {group.heading && (
                      <div className="training-report__group-header">
                        <span
                          className="training-report__initials"
                          aria-hidden="true"
                          style={group.trainerId === null ? undefined : initialsStyle(trainerColor(group.trainerId, colorById.get(group.trainerId)))}
                        >
                          {nameInitials(group.heading)}
                        </span>
                        <h3>{group.heading}</h3>
                      </div>
                    )}
                    <ReportTable group={group} showTrainer={!grouped} />
                    {grouped && <p className="training-report__totals">{totalsLabel(group.totals)}</p>}
                  </div>
                ))}
            </section>
          )}
        </Gutter>
      </div>
    </DefaultTemplate>
  );
}
