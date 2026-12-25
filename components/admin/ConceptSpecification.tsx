"use client";

import { Button, useAuth, useDocumentInfo, useFormModified } from "@payloadcms/ui";
import { useEffect, useState } from "react";

import { blockingCount } from "@/lib/concepts/record";
import { canWorkOn } from "@/lib/concepts/workflow";
import { dayLabel } from "@/lib/expenses/view";
import type { ConceptRevision, ProductConcept, User } from "@/payload-types";

import { idOfUser, postConcept } from "./concept-client";

type Approved = Pick<ConceptRevision, "id" | "revision" | "approvedByName" | "approvedAt">;

/** Drafting the specification, and its PDFs: the draft, and every approved revision. */
export function ConceptSpecification() {
  const { id, initialData, savedDocumentData } = useDocumentInfo();
  const { user } = useAuth<User>();
  const modified = useFormModified();
  const [approved, setApproved] = useState<Approved[]>([]);
  const [withCost, setWithCost] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [error, setError] = useState("");

  const concept = (savedDocumentData ?? initialData) as ProductConcept | undefined;
  const isStarted = Boolean(id && concept?.status && concept.status !== "draft");

  useEffect(() => {
    if (!isStarted) return;
    const query = `where[concept][equals]=${id}&sort=-revision&depth=0&pagination=false&select[revision]=true&select[approvedByName]=true&select[approvedAt]=true`;
    fetch(`/api/concept-revisions?${query}`, { credentials: "include" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then(({ docs }: { docs: Approved[] }) => setApproved(docs))
      .catch(() => setError("The approved specifications could not be loaded. Reload the page."));
  }, [id, isStarted]);

  if (!isStarted || !concept || !user) return null;
  const hasDraft = Boolean(concept.spec?.sections?.length);
  const isApproved = approved.some(({ revision }) => revision === concept.revision);
  const canDraft = concept.status === "inDiscovery" && canWorkOn(user, idOfUser(concept.submitter));
  const isBlocked = concept.conversation?.at(-1)?.from !== "ai" || blockingCount(concept.openItems) > 0;
  if (!hasDraft && !canDraft && !approved.length) return null;

  async function draft() {
    setDrafting(true);
    setError("");
    const failure = await postConcept(id!, "draft", {});
    // The whole page: the specification's fields changed too.
    if (!failure) return window.location.reload();
    setError(failure);
    setDrafting(false);
  }

  const pdf = (revision?: number) => {
    const params = new URLSearchParams({ ...(revision && { revision: String(revision) }), ...(withCost && { cost: "1" }) });
    return `/api/product-concepts/${id}/specification?${params}`;
  };

  return (
    <section className="concept-spec" aria-labelledby="concept-spec-title">
      <h2 id="concept-spec-title">Specification for the factory</h2>
      {canDraft && (
        <p className="concept-status__help">
          {isBlocked
            ? "The AI drafts it once it has reviewed the concept and no blocking items are left."
            : !hasDraft
              ? "No blocking items are left. Have the AI draft the specification, then check it before asking for approval."
              : concept.specIsCurrent
                ? "Check the draft below and correct it if needed, then ask for approval."
                : "The concept changed after this was drafted. Draft it again before asking for approval; your corrections are taken into account."}
        </p>
      )}
      {canDraft && !drafting && !isBlocked && (
        <div className="concept-status__buttons">
          <Button buttonStyle={concept.specIsCurrent ? "secondary" : "primary"} size="medium" margin={false} disabled={modified} onClick={() => void draft()}>
            {hasDraft ? "Draft it again" : "Draft the specification"}
          </Button>
        </div>
      )}
      {canDraft && !isBlocked && modified && <p className="concept-status__help">Save your changes first.</p>}
      <p role="status" className="concept-status__help">
        {drafting && "The AI is writing the specification. This can take a few minutes; keep this page open."}
      </p>
      {error && (
        <p role="alert" className="training-form__error">
          {error}
        </p>
      )}
      <ul>
        {hasDraft && !isApproved && (
          <li>
            <a href={pdf()} download>
              Download the draft (PDF)
            </a>{" "}
            Marked as not approved.
          </li>
        )}
        {approved.map(({ id: key, revision, approvedByName, approvedAt }) => (
          <li key={key}>
            <a href={pdf(revision)} download>
              Download revision {revision} (PDF)
            </a>{" "}
            Approved by {approvedByName}, {dayLabel(approvedAt)}
          </li>
        ))}
      </ul>
      {(hasDraft || approved.length > 0) && typeof concept.targetCost === "number" && (
        <label className="concept-spec__cost">
          <input type="checkbox" checked={withCost} onChange={(event) => setWithCost(event.target.checked)} /> Include target cost
        </label>
      )}
    </section>
  );
}
