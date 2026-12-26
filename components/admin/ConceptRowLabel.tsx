"use client";

import { useRowLabel } from "@payloadcms/ui";
import { useEffect, useState } from "react";

import type { Decision, OpenItem } from "@/lib/concepts/record";
import { fileLabel } from "@/lib/concepts/options";
import { ASKED_OF, DECISION_KINDS } from "@/lib/concepts/record";
import type { ConceptFile } from "@/payload-types";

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

/** Larger pictures would slow the page down: these show their type instead. */
const MAX_PREVIEW_BYTES = 5 * 1024 * 1024;

/** A small preview of a concept's file, or its type. */
function Preview({ file }: { file?: number | ConceptFile | null }) {
  const [loaded, setLoaded] = useState<ConceptFile | null>(null);
  const id = typeof file === "object" ? file?.id : file;

  useEffect(() => {
    if (!id) return;
    const request = new AbortController();
    fetch(`/api/concept-files/${id}?depth=0`, { credentials: "include", signal: request.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then(setLoaded)
      .catch(() => null);
    return () => request.abort();
  }, [id]);

  const doc = loaded?.id === id ? loaded : null;
  const isPicture = doc?.url && doc.mimeType?.startsWith("image/") && (doc.filesize ?? 0) <= MAX_PREVIEW_BYTES;
  return (
    <span className="concept-file__preview">
      {isPicture ? (
        // eslint-disable-next-line @next/next/no-img-element -- private: served by Payload to signed-in staff only
        <img src={doc.url!} alt="" loading="lazy" />
      ) : (
        doc?.filename?.split(".").pop()?.toUpperCase()
      )}
    </span>
  );
}

export function FileLabel() {
  const { data, rowNumber } = useRowLabel<{ file?: number | ConceptFile; note?: string; standing?: string; aiGenerated?: boolean }>();
  return (
    <span className="concept-row concept-file">
      <Preview file={data.file} />
      <span>
        {`File ${(rowNumber ?? 0) + 1} `}
        <span className={`status-pill concept-row__tag concept-row__tag--${data.aiGenerated ? "ai" : "open"}`}>{fileLabel(data.standing, data.aiGenerated)}</span>{" "}
        <span className="concept-file__note">{data.note}</span>
      </span>
    </span>
  );
}
