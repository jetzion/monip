"use client";

import { Button, Popup, PopupList, useAuth, useDocumentInfo, useFormModified, useTabsField } from "@payloadcms/ui";
import { type ChangeEvent, useEffect, useState } from "react";

import { nextStep } from "@/lib/concepts/next-step";
import { CONCEPT_ACTIONS, type ConceptAction, OUTCOMES, statusLabel } from "@/lib/concepts/options";
import { blockingCount } from "@/lib/concepts/record";
import { type ConceptTab, TABS, TABS_PATH } from "@/lib/concepts/tabs";
import { availableActions, NEEDS_COMMENT } from "@/lib/concepts/workflow";
import { dayLabel } from "@/lib/expenses/view";
import type { ProductConcept, User } from "@/payload-types";

import { ASK_AI, idOfUser, postConcept, showAfterReload, takeNextTab } from "./concept-client";

/** These ask for something first; the others are done at once. */
const ASKS: ConceptAction[] = ["request-approval", "approve", "return", "send", "revise", "hold", "close"];

/** After these, the AI product manager looks at the concept. */
const ASKS_AI: ConceptAction[] = ["start-review", "revise"];

const actionOf = (value: string) => CONCEPT_ACTIONS.find((action) => action.value === value);

/** Seldom needed, so in the More menu. */
const IN_MENU: ConceptAction[] = ["hold", "close"];

/** For fields the panel shows. */
export const ShownInPanel = () => null;

/** The bar above a concept: its status, what to do next, and its history. It stays in view. */
export function ConceptStatus() {
  const { id, initialData, savedDocumentData } = useDocumentInfo();
  const { user } = useAuth<User>();
  const modified = useFormModified();
  const { activeTab, setActiveTab } = useTabsField({ path: TABS_PATH });
  const [asking, setAsking] = useState<ConceptAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState("");

  // Later, not now: the form sets its fields after this effect, which would undo the tab.
  useEffect(() => {
    const tab = id ? takeNextTab(id) : null;
    if (tab) setTimeout(() => setActiveTab(TABS[tab]));
  }, [id, setActiveTab]);

  const concept = (savedDocumentData ?? initialData) as ProductConcept | undefined;
  if (!id || !user || !concept?.status) return <p className="concept-status__help">Save the concept to start working on it.</p>;

  const actions = availableActions({ status: concept.status, submitterId: idOfUser(concept.submitter) }, user);
  const next = nextStep(concept, actions);
  const others = actions.filter((action) => action !== next.action && action !== "request-approval" && !IN_MENU.includes(action));
  const inMenu = actions.filter((action) => IN_MENU.includes(action));
  const open = concept.openItems?.length ?? 0;
  const blocking = blockingCount(concept.openItems);
  const isDisabled = busy || modified;

  /** Calls the server, then loads the whole page: which fields can be changed depends on the status. */
  async function run(path: string, data: object = {}, tab?: ConceptTab) {
    setBusy(true);
    setError("");
    const failure = await postConcept(id!, path, data);
    if (failure) {
      setError(failure);
      return setBusy(false);
    }
    if (tab) showAfterReload(id!, tab);
    window.location.reload();
  }

  async function act(action: ConceptAction, data: object = {}) {
    const asksAi = ASKS_AI.includes(action);
    if (asksAi) sessionStorage.setItem(ASK_AI, String(id));
    await run(action, data, asksAi ? "conversation" : action === "send" ? "factory" : undefined);
  }

  async function draft() {
    setDrafting(true);
    await run("draft", {}, "specification");
    setDrafting(false);
  }

  const start = (action: ConceptAction) => (ASKS.includes(action) ? setAsking(action) : void act(action));

  return (
    <section className="concept-status" aria-label="Status">
      <div className="concept-status__bar">
        <p className="concept-status__now">
          <span className={`status-pill status-pill--${concept.status}`}>{statusLabel(concept.status)}</span>
          <span>Revision {concept.revision}</span>
          {concept.outcome && <span>Outcome: {OUTCOMES.find(({ value }) => value === concept.outcome)?.label}</span>}
          {open > 0 && (
            <button type="button" className="concept-status__link" onClick={() => setActiveTab(TABS.record)}>
              {open} open {open === 1 ? "item" : "items"}
              {blocking > 0 && `, ${blocking} blocking`}
            </button>
          )}
          <button type="button" className="concept-status__link" aria-expanded={showHistory} onClick={() => setShowHistory(!showHistory)}>
            History
          </button>
        </p>
        <p className="concept-status__help">{modified && actions.length > 0 ? "Save your changes to use these buttons." : next.text}</p>
        {!asking && (
          <div className="concept-status__buttons">
            {next.action && (
              <Button size="medium" margin={false} disabled={isDisabled} onClick={() => start(next.action!)}>
                {actionOf(next.action)?.button}
              </Button>
            )}
            {next.canDraft && (
              <Button size="medium" margin={false} disabled={isDisabled} onClick={() => void draft()}>
                {next.label}
              </Button>
            )}
            {next.tab && (activeTab ?? TABS.conversation) !== TABS[next.tab] && (
              <Button size="medium" margin={false} onClick={() => setActiveTab(TABS[next.tab!])}>
                {next.label}
              </Button>
            )}
            {others.map((action) => (
              <Button key={action} buttonStyle="secondary" size="medium" margin={false} disabled={isDisabled} onClick={() => start(action)}>
                {actionOf(action)?.button}
              </Button>
            ))}
            {inMenu.length > 0 && (
              <Popup
                button={<span className="concept-status__more">More</span>}
                buttonType="custom"
                caret={false}
                disabled={isDisabled}
                horizontalAlign="right"
                size="fit-content"
                render={({ close }) => (
                  <PopupList.ButtonGroup>
                    {next.action === "request-approval" && (
                      <PopupList.Button
                        onClick={() => {
                          close();
                          void draft();
                        }}
                      >
                        Draft the specification again
                      </PopupList.Button>
                    )}
                    {inMenu.map((action) => (
                      <PopupList.Button
                        key={action}
                        onClick={() => {
                          close();
                          start(action);
                        }}
                      >
                        {actionOf(action)?.button}
                      </PopupList.Button>
                    ))}
                  </PopupList.ButtonGroup>
                )}
              />
            )}
          </div>
        )}
      </div>
      {asking && <Ask action={asking} busy={isDisabled} onCancel={() => setAsking(null)} onSubmit={(data) => act(asking, data)} />}
      <p role="status" className="concept-status__help">
        {drafting && "The AI is writing the specification. This can take a few minutes; keep this page open."}
      </p>
      {error && (
        <p role="alert" className="training-form__error">
          {error}
        </p>
      )}
      {showHistory && <History concept={concept} />}
    </section>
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
