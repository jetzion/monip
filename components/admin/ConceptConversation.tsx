"use client";

import { Button, useAuth, useDocumentInfo, useFormModified } from "@payloadcms/ui";
import { useEffect, useRef, useState } from "react";

import { blockingCount } from "@/lib/concepts/record";
import { canWorkOn } from "@/lib/concepts/workflow";
import { dayLabel } from "@/lib/expenses/view";
import type { ProductConcept, User } from "@/payload-types";

import { ASK_AI, idOfUser, postConcept } from "./concept-client";
import { ConceptPicture } from "./ConceptPicture";

const MAX_MESSAGE = 4000;

/** The conversation with the AI product manager: its feedback and questions, and staff's answers. */
export function ConceptConversation() {
  const { id, initialData, savedDocumentData } = useDocumentInfo();
  const { user } = useAuth<User>();
  const modified = useFormModified();
  const [message, setMessage] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const asked = useRef(false);

  async function ask(text: string) {
    setAsking(true);
    setError("");
    const failure = await postConcept(id!, "discuss", { message: text });
    // The whole page: the record's fields changed too.
    if (!failure) return window.location.reload();
    setError(failure);
    setAsking(false);
  }

  const concept = (savedDocumentData ?? initialData) as ProductConcept | undefined;
  const isOpen = concept?.status === "inDiscovery" && Boolean(user) && canWorkOn(user!, idOfUser(concept.submitter));

  // Starting a review or a revision asks the AI at once.
  useEffect(() => {
    if (!isOpen || asked.current || sessionStorage.getItem(ASK_AI) !== String(id)) return;
    asked.current = true;
    sessionStorage.removeItem(ASK_AI);
    void ask("");
  });

  if (!id || !concept || concept.status === "draft") return null;
  const messages = concept.conversation ?? [];
  if (!messages.length && !isOpen) return null;
  const last = messages.at(-1);
  const awaitsAi = last?.from !== "ai";
  const blocking = blockingCount(concept.openItems);

  return (
    <section className="concept-chat" aria-labelledby="concept-chat-title">
      <h2 id="concept-chat-title">AI product manager</h2>
      {messages.length === 0 && !asking && <p className="concept-status__help">The AI has not looked at this concept yet.</p>}
      <ol>
        {messages.map((entry) => (
          <li key={entry.id} className={`concept-chat__entry concept-chat__entry--${entry.from}`}>
            <p className="concept-chat__by">
              <strong>{entry.from === "ai" ? "AI product manager" : entry.byName}</strong> {dayLabel(entry.at)}
            </p>
            <p className="concept-chat__text">{entry.text}</p>
          </li>
        ))}
        {asking && message && (
          <li className="concept-chat__entry concept-chat__entry--staff">
            <p className="concept-chat__text">{message}</p>
          </li>
        )}
      </ol>
      {isOpen && last?.ready && blocking === 0 && (
        <p className="concept-chat__ready">The AI thinks this is ready. Check the record below, then have it draft the specification.</p>
      )}
      <p role="status" className="concept-status__help">
        {asking && "The AI is reviewing the concept. This can take a minute; keep this page open."}
      </p>
      {error && (
        <p role="alert" className="training-form__error">
          {error}
        </p>
      )}
      {isOpen && !asking && (
        <div className="concept-status__ask">
          {modified && <p className="concept-status__help">Save your changes to continue the conversation.</p>}
          {awaitsAi && (
            <div className="concept-status__buttons">
              <Button size="medium" margin={false} disabled={modified} onClick={() => void ask("")}>
                {messages.length ? "Ask the AI again" : "Ask the AI to review this concept"}
              </Button>
            </div>
          )}
          {messages.length > 0 && (
            <>
              <label htmlFor="concept-message">Your answer</label>
              <textarea id="concept-message" className="training-form__time" rows={4} maxLength={MAX_MESSAGE} value={message} onChange={(event) => setMessage(event.target.value)} />
              <div className="concept-status__buttons">
                <Button size="medium" margin={false} disabled={modified || !message.trim()} onClick={() => void ask(message)}>
                  Send
                </Button>
              </div>
            </>
          )}
          {!awaitsAi && <ConceptPicture conceptId={id} idea={last?.imageIdea ?? ""} disabled={modified} />}
          <p className="concept-status__help">The AI can be wrong. A supplier must confirm what it says about manufacturing, safety, and compliance.</p>
        </div>
      )}
    </section>
  );
}
