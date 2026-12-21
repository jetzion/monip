"use client";

import { type ReactNode, useState } from "react";

type Props = {
  /** Prefix of the title and body ids. */
  id: string;
  title: string;
  className: string;
  children: ReactNode;
};

/** A planner panel whose title opens and closes its body, like Plan settings. Starts open. */
export function TrainingPlannerPanel({ id, title, className, children }: Props) {
  const [open, setOpen] = useState(true);
  return (
    <section className={className} aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`}>
        <button
          type="button"
          className="training-planner__toggle"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={() => setOpen(!open)}
        >
          {title}
        </button>
      </h3>
      <div id={`${id}-body`} className="training-planner__panel-body" hidden={!open}>
        {children}
      </div>
    </section>
  );
}
