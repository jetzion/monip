"use client";

import { Button } from "@payloadcms/ui";
import { useState } from "react";

import { postConcept, showAfterReload } from "./concept-client";

type Props = { conceptId: number | string; idea: string; disabled: boolean };

/** Asks the AI for a concept picture; it is made only when a person clicks, since each one costs money. */
export function ConceptPicture({ conceptId, idea, disabled }: Props) {
  const [description, setDescription] = useState(idea);
  const [drawing, setDrawing] = useState(false);
  const [error, setError] = useState("");

  async function draw() {
    setDrawing(true);
    setError("");
    const failure = await postConcept(conceptId, "picture", { description });
    // The whole page: the picture is one of the concept's files.
    if (!failure) {
      showAfterReload(conceptId, "details");
      return window.location.reload();
    }
    setError(failure);
    setDrawing(false);
  }

  return (
    <details className="concept-picture" open={Boolean(idea)}>
      <summary>{idea ? "The AI suggests a picture" : "Create a picture with AI"}</summary>
      <div className="concept-status__ask">
        <label htmlFor="concept-picture">What should it show?</label>
        <textarea id="concept-picture" className="training-form__time" rows={3} maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} />
        <p className="concept-status__help">It is added to Images and files, labeled as AI-generated and illustrative. It is not a production drawing.</p>
        <div className="concept-status__buttons">
          <Button buttonStyle="secondary" size="medium" margin={false} disabled={disabled || drawing || !description.trim()} onClick={() => void draw()}>
            Create picture
          </Button>
        </div>
        <p role="status" className="concept-status__help">
          {drawing && "The AI is drawing. This can take a minute; keep this page open."}
        </p>
        {error && (
          <p role="alert" className="training-form__error">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
