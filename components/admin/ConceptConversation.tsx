"use client";

import type { DefaultTypedEditorState } from "@payloadcms/richtext-lexical";
import { RichText } from "@payloadcms/richtext-lexical/react";
import { Button, useAuth, useDocumentInfo, useFormModified, useTabsField } from "@payloadcms/ui";
import { useEffect, useRef, useState } from "react";

import { blockingCount } from "@/lib/concepts/record";
import { questionIn, rounds } from "@/lib/concepts/rounds";
import { TABS, TABS_PATH } from "@/lib/concepts/tabs";
import { canWorkOn } from "@/lib/concepts/workflow";
import { dayLabel } from "@/lib/expenses/view";
import { richTextToPlain } from "@/lib/rich-text";
import type { ProductConcept, User } from "@/payload-types";

import { ASK_AI, idOfUser, postConcept, showAfterReload } from "./concept-client";
import { ConceptAnswer } from "./ConceptAnswer";
import { ConceptPicture } from "./ConceptPicture";

type Entry = NonNullable<ProductConcept["conversation"]>[number];

/** A question from the AI, or what staff wrote. */
const Messages = ({ entries }: { entries: Entry[] }) => (
  <ol>
    {entries.map((entry) => (
      <li key={entry.id} className={`concept-chat__entry concept-chat__entry--${entry.from}`}>
        <p className="concept-chat__by">
          <strong>{entry.from === "ai" ? "AI product manager" : entry.byName}</strong> {dayLabel(entry.at)}
        </p>
        {entry.rich ? <RichText className="concept-chat__rich" data={entry.rich} /> : <p className="concept-chat__text">{entry.text}</p>}
      </li>
    ))}
  </ol>
);

/**
 * The conversation with the AI product manager: its newest question and the answer field first, older questions collapsed below.
 * It stands beside the tabs and hides itself, since Payload removes a tab's content: an unsent answer would be lost.
 */
export function ConceptConversation() {
  const { id, initialData, savedDocumentData } = useDocumentInfo();
  const { user } = useAuth<User>();
  const modified = useFormModified();
  const { activeTab } = useTabsField({ path: TABS_PATH });
  const [answer, setAnswer] = useState<DefaultTypedEditorState>();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const asked = useRef(false);

  async function ask(withAnswer = false) {
    setAsking(true);
    setError("");
    const failure = await postConcept(id!, "discuss", withAnswer ? { answer } : {});
    // The whole page: the record's fields changed too.
    if (!failure) {
      showAfterReload(id!, "conversation");
      return window.location.reload();
    }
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
    void ask();
  });

  if (!id || !concept || concept.status === "draft") return null;
  const messages = concept.conversation ?? [];
  const last = messages.at(-1);
  const [latest, ...older] = rounds(messages);
  const awaitsAi = last?.from !== "ai";
  const blocking = blockingCount(concept.openItems);

  return (
    <section className="concept-chat" aria-labelledby="concept-chat-title" hidden={(activeTab ?? TABS.conversation) !== TABS.conversation}>
      <h2 id="concept-chat-title">AI product manager</h2>
      {messages.length === 0 && !asking && <p className="concept-status__help">The AI has not looked at this concept yet.</p>}
      {latest && <Messages entries={latest} />}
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
      {isOpen && (
        // Hidden, not removed, while the AI works: an answer that could not be sent stays in the editor.
        <div className="concept-status__ask" hidden={asking}>
          {modified && <p className="concept-status__help">Save your changes to continue the conversation.</p>}
          {awaitsAi && (
            <div className="concept-status__buttons">
              <Button size="medium" margin={false} disabled={modified} onClick={() => void ask()}>
                {messages.length ? "Ask the AI again" : "Ask the AI to review this concept"}
              </Button>
            </div>
          )}
          {messages.length > 0 && (
            <>
              <ConceptAnswer value={answer} onChange={setAnswer} />
              <div className="concept-status__buttons">
                <Button size="medium" margin={false} disabled={modified || !richTextToPlain(answer)} onClick={() => void ask(true)}>
                  Send
                </Button>
              </div>
            </>
          )}
          {!awaitsAi && <ConceptPicture conceptId={id} idea={last?.imageIdea ?? ""} disabled={modified} />}
          <p className="concept-status__help">The AI can be wrong. A supplier must confirm what it says about manufacturing, safety, and compliance.</p>
        </div>
      )}
      {older.length > 0 && (
        <details className="concept-chat__older">
          <summary>{older.length === 1 ? "Show the earlier question" : `Show ${older.length} earlier questions`}</summary>
          {older.map((entries, index) => (
            <details key={entries[0].id}>
              <summary>
                {older.length - index}. {questionIn(entries[0].text)} <span>{dayLabel(entries[0].at)}</span>
              </summary>
              <Messages entries={entries} />
            </details>
          ))}
        </details>
      )}
    </section>
  );
}
