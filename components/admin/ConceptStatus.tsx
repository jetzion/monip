"use client";

import { Button, useAuth, useDocumentInfo, useFormModified } from "@payloadcms/ui";
import { type ChangeEvent, useState } from "react";

import { CONCEPT_ACTIONS, type ConceptAction, type ConceptStatus as Status, OUTCOMES, statusLabel } from "@/lib/concepts/options";
import { availableActions, NEEDS_COMMENT } from "@/lib/concepts/workflow";
import { dayLabel } from "@/lib/expenses/view";
import type { ProductConcept, User } from "@/payload-types";

import { ASK_AI, idOfUser, postConcept } from "./concept-client";

/** The step that moves a concept forward is the main button. */
const FORWARD: ConceptAction[] = ["start-review", "request-approval", "approve", "send", "resume"];
/** These ask for something first; the others are done at once. */
const ASKS: ConceptAction[] = ["request-approval", "approve", "return", "send", "revise", "hold", "close"];

/** After these, the AI product manager looks at the concept. */
const ASKS_AI: ConceptAction[] = ["start-review", "revise"];

const actionOf = (value: string) => CONCEPT_ACTIONS.find((action) => action.value === value);

const HELP: Record<Status, string> = {
  draft: "Add a description or images, save, then start the review: the AI product manager gives feedback and asks questions.",
  inDiscovery: "Answer the AI product manager's questions. When no blocking items are left, have it draft the specification, check it, and ask for approval.",
  readyForApproval: "Waiting for an admin to check the specification. Nothing can be changed until it is approved, returned, or withdrawn.",
  readyForFactory: "Approved. Download the PDF and send it yourself, then record when it was sent. A change starts a new revision.",
  withFactory: "Record the factory's questions and sample results below. A change to the product starts a new revision.",
  onHold: "Paused. Resume it to continue where it was.",
  closed: "Finished. An admin can reopen it.",
};

/** For fields the panel shows. */
export const ShownInPanel = () => null;

/** A concept's status, the buttons this person can use, and its history. */
export function ConceptStatus() {
  const { id, initialData, savedDocumentData } = useDocumentInfo();
  const { user } = useAuth<User>();
  const modified = useFormModified();
  const [asking, setAsking] = useState<ConceptAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const concept = (savedDocumentData ?? initialData) as ProductConcept | undefined;
  if (!id || !user || !concept?.status) return <p className="concept-status__help">Save the concept to start working on it.</p>;

  const actions = availableActions({ status: concept.status, submitterId: idOfUser(concept.submitter) }, user);

  async function run(action: ConceptAction, data: object = {}) {
    setBusy(true);
    setError("");
    const failure = await postConcept(id!, action, data);
    if (failure) {
      setError(failure);
      return setBusy(false);
    }
    if (ASKS_AI.includes(action)) sessionStorage.setItem(ASK_AI, String(id));
    // The whole page: which fields can be changed depends on the status.
    window.location.reload();
  }

  return (
    <div className="concept-status">
      <p className="concept-status__now">
        <span className={`status-pill status-pill--${concept.status}`}>{statusLabel(concept.status)}</span> Revision {concept.revision}
      </p>
      {concept.outcome && <p>Outcome: {OUTCOMES.find(({ value }) => value === concept.outcome)?.label}</p>}
      <p className="concept-status__help">{HELP[concept.status]}</p>
      {modified && actions.length > 0 && <p className="concept-status__help">Save your changes to use these buttons.</p>}
      {asking ? (
        <Ask action={asking} busy={busy || modified} onCancel={() => setAsking(null)} onSubmit={(data) => run(asking, data)} />
      ) : (
        <div className="concept-status__buttons">
          {actions.map((action) => (
            <Button
              key={action}
              buttonStyle={FORWARD.includes(action) ? "primary" : "secondary"}
              size="medium"
              margin={false}
              disabled={busy || modified}
              onClick={() => (ASKS.includes(action) ? setAsking(action) : void run(action))}
            >
              {actionOf(action)?.button}
            </Button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="training-form__error">
          {error}
        </p>
      )}
      <History concept={concept} />
    </div>
  );
}

type AskProps = { action: ConceptAction; busy: boolean; onCancel: () => void; onSubmit: (data: object) => void };

/** The details an action needs, and a comment for the history. Not a form element: it sits inside Payload's own form. */
function Ask({ action, busy, onCancel, onSubmit }: AskProps) {
  const [data, setData] = useState({ comment: "", factoryName: "", sentOn: new Date().toLocaleDateString("en-CA"), outcome: "" });
  const set = (name: keyof typeof data) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setData({ ...data, [name]: event.target.value });
  const required = NEEDS_COMMENT.includes(action);
  const label = action === "revise" ? "What is changing, and why?" : required ? "What needs to change?" : "Comment (optional)";
  return (
    <div className="concept-status__ask">
      {action === "send" && (
        <>
          <label htmlFor="concept-factory">Factory</label>
          <input id="concept-factory" type="text" className="training-form__time" maxLength={200} value={data.factoryName} onChange={set("factoryName")} />
          <label htmlFor="concept-sent">Date sent</label>
          <input id="concept-sent" type="date" className="training-form__time" value={data.sentOn} onChange={set("sentOn")} />
        </>
      )}
      {action === "close" && (
        <>
          <label htmlFor="concept-outcome">How did it end?</label>
          <select id="concept-outcome" className="training-form__time" value={data.outcome} onChange={set("outcome")}>
            <option value="">Choose</option>
            {OUTCOMES.map(({ label: text, value }) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </>
      )}
      <label htmlFor="concept-comment">{label}</label>
      <textarea id="concept-comment" className="training-form__time" rows={3} maxLength={1000} value={data.comment} onChange={set("comment")} />
      <div className="concept-status__buttons">
        <Button size="medium" margin={false} disabled={busy} onClick={() => onSubmit(data)}>
          {actionOf(action)?.button}
        </Button>
        <Button buttonStyle="secondary" size="medium" margin={false} disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** What happened, newest first. */
function History({ concept }: { concept: ProductConcept }) {
  return (
    <section className="expense-history" aria-labelledby="concept-history-title">
      <h2 id="concept-history-title">History</h2>
      <ol>
        {[...(concept.history ?? [])].reverse().map((event) => (
          <li key={event.id}>
            <strong>{actionOf(event.action)?.label}</strong> by {event.byName}, {dayLabel(event.at)}
            {event.comment && <p>{event.comment}</p>}
          </li>
        ))}
        <li>
          <strong>Submitted</strong> by {concept.submitterName}, {dayLabel(concept.createdAt)}
        </li>
      </ol>
    </section>
  );
}
