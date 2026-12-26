"use client";

import { Button, useFormFields } from "@payloadcms/ui";
import { useEffect, useState } from "react";

import type { InstructionsName } from "@/lib/concepts/instructions";
import { errorMessages } from "@/lib/training/form";
import type { ProductConcept } from "@/payload-types";

type Answers = { saved: string; draft: string };
const FAILED = "This did not work. Check your connection and try again.";

/** Tries the unsaved instructions on a concept, beside the saved ones. Nothing is saved. */
export function TryInstructions({ name }: { name: InstructionsName }) {
  const text = useFormFields(([fields]) => fields[name]?.value);
  const [concepts, setConcepts] = useState<Pick<ProductConcept, "id" | "name">[]>([]);
  const [concept, setConcept] = useState("");
  const [trying, setTrying] = useState(false);
  const [answers, setAnswers] = useState<Answers | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/product-concepts?depth=0&sort=-updatedAt&limit=100&select[name]=true", { credentials: "include" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then(({ docs }) => setConcepts(docs))
      .catch(() => setError("The concepts could not be loaded. Reload the page."));
  }, []);

  async function run() {
    setTrying(true);
    setError("");
    setAnswers(null);
    const response = await fetch("/api/globals/ai-instructions/try", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, text: text ?? "", concept: Number(concept) }),
    }).catch(() => null);
    const result = await response?.json().catch(() => null);
    if (response?.ok && result) setAnswers(result);
    else setError(result?.errors?.length ? errorMessages(result).join(" ") : FAILED);
    setTrying(false);
  }

  const id = `try-${name}`;
  return (
    <section className="try-instructions" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>Try the {name === "questions" ? "questions" : "specification"} before saving</h2>
      <p className="concept-status__help">
        {name === "questions"
          ? "The AI replies again to the last answer in a concept, or gives its first review: once with the saved text, once with the text above."
          : "The AI drafts a concept's specification twice: with the saved text, and with the text above."}{" "}
        Nothing is saved, and the concept does not change.
      </p>
      <label htmlFor={id}>Concept</label>
      <div className="try-instructions__row">
        <select id={id} className="training-form__time" value={concept} onChange={(event) => setConcept(event.target.value)}>
          <option value="">Choose a concept</option>
          {concepts.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <Button buttonStyle="secondary" size="medium" margin={false} disabled={!concept || trying} onClick={() => void run()}>
          Compare answers
        </Button>
      </div>
      <p role="status" className="concept-status__help">
        {trying && "The AI is answering twice. This can take a few minutes; keep this page open."}
      </p>
      {error && (
        <p role="alert" className="training-form__error">
          {error}
        </p>
      )}
      {answers && (
        <div className="try-instructions__answers">
          <div>
            <h3>With the saved text</h3>
            <p>{answers.saved}</p>
          </div>
          <div>
            <h3>With your changes</h3>
            <p>{answers.draft}</p>
          </div>
        </div>
      )}
    </section>
  );
}
