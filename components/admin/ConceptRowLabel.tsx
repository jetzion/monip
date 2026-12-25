"use client";

import { useRowLabel } from "@payloadcms/ui";

import type { Decision, OpenItem } from "@/lib/concepts/record";
import { fileLabel } from "@/lib/concepts/options";
import { ASKED_OF, DECISION_KINDS } from "@/lib/concepts/record";

/** A folded row of the record, readable without opening it. */
function Label({ tag, tone, text, byStaff }: { tag?: string; tone: string; text?: string; byStaff?: boolean | null }) {
  return (
    <span className="concept-row">
      <span className={`status-pill concept-row__tag concept-row__tag--${tone}`}>{tag}</span> {text || "New entry"}
      {byStaff && <em> (edited by staff)</em>}
    </span>
  );
}

export function DecisionLabel() {
  const { data } = useRowLabel<Decision>();
  return <Label tag={DECISION_KINDS.find(({ value }) => value === data.kind)?.label} tone={data.kind} text={data.text} byStaff={data.byStaff} />;
}

export function OpenItemLabel() {
  const { data } = useRowLabel<OpenItem>();
  const who = ASKED_OF.find(({ value }) => value === data.askedOf)?.label;
  return <Label tag={data.blocking ? `Blocking: ${who}` : who} tone={data.blocking ? "blocking" : "open"} text={data.text} byStaff={data.byStaff} />;
}

export function SectionLabel() {
  const { data, rowNumber } = useRowLabel<{ title?: string }>();
  return <span className="concept-row">{`${(rowNumber ?? 0) + 1}. ${data.title || "New section"}`}</span>;
}

export function FileLabel() {
  const { data, rowNumber } = useRowLabel<{ note?: string; standing?: string; aiGenerated?: boolean }>();
  return (
    <span className="concept-row">
      {`File ${(rowNumber ?? 0) + 1} `}
      <span className={`status-pill concept-row__tag concept-row__tag--${data.aiGenerated ? "ai" : "open"}`}>{fileLabel(data.standing, data.aiGenerated)}</span> {data.note}
    </span>
  );
}
