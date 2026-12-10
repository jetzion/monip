"use client";

import { Button, useAllFormFields, useConfig, useForm } from "@payloadcms/ui";
import { useState } from "react";

import {
  hasDescribeInput,
  TARGET_LABELS,
  type DescribeRequest,
  type DescribeTarget,
} from "@/lib/describe/product-description";
import type { Product } from "@/payload-types";

const id = (value: unknown) => (typeof value === "number" ? value : null);

/** Picks the fields the AI needs from the current, possibly unsaved, form data. */
function describeRequest(data: Partial<Product>, target: DescribeTarget): DescribeRequest {
  const gallery = Array.isArray(data.gallery) ? data.gallery.map(id) : [];
  const seo = target === "seoTitle" || target === "seoDescription";
  return {
    target,
    name: data.name,
    aiInstructions: (seo ? data.seo?.aiInstructions : data.aiInstructions) ?? undefined,
    // A new summary should not repeat the old one.
    summary: target === "summary" ? undefined : data.summary,
    categoryId: id(data.category),
    subcategoryId: id(data.subcategory),
    tags: data.tags ?? [],
    materials: data.materials ?? [],
    customizationOptions: data.customizationOptions ?? [],
    applications: data.applications ?? [],
    // An empty array field is held in form state as its row count (0), not [].
    specifications: Array.isArray(data.specifications)
      ? data.specifications.map(({ label, value }) => ({ label, value }))
      : [],
    imageIds: [id(data.primaryImage), ...gallery].filter((value): value is number => value !== null),
  };
}

/** The form field each target fills. */
const FIELD_PATHS: Record<DescribeTarget, string> = {
  description: "description",
  summary: "summary",
  seoTitle: "seo.title",
  seoDescription: "seo.description",
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Admin button that asks the AI to draft one or more fields (`targets`, set
 * with clientProps; `label` names them on the button) from the entered images
 * and data. It replaces those fields in the form only; the editor reviews them
 * and saves as usual.
 */
export function DescribeProductButton({
  targets = ["description"],
  label = TARGET_LABELS[targets[0]],
}: {
  targets?: DescribeTarget[];
  label?: string;
}) {
  useAllFormFields();
  const { getData, dispatchFields, setModified } = useForm();
  const { config } = useConfig();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const data = getData() as Partial<Product>;
  const requests = targets.map((target) => describeRequest(data, target));
  const enabled = hasDescribeInput(requests[0], requests[0].imageIds.length) || requests[0].categoryId !== null;
  const failed = `The ${label} could not be written. Please try again.`;
  const fields = targets.map((target) => capitalize(TARGET_LABELS[target])).join(" and ");

  /** Asks for one target and fills its field; returns an error message on failure. */
  async function write(request: DescribeRequest): Promise<string | null> {
    const response = await fetch(`${config.serverURL}${config.routes.api}/products/describe`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    const body = (await response.json()) as { value?: unknown; error?: string };
    if (!response.ok || !body.value) return body.error ?? failed;
    const path = FIELD_PATHS[request.target];
    dispatchFields({ type: "UPDATE", path, value: body.value, initialValue: body.value });
    setModified(true);
    return null;
  }

  async function generate() {
    setBusy(true);
    setMessage(null);
    try {
      for (const request of requests) {
        const error = await write(request);
        if (error) {
          setMessage(error);
          return;
        }
      }
      setMessage(`${capitalize(label)} written. Review ${targets.length > 1 ? "them" : "it"}, then save.`);
    } catch {
      setMessage(failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginBottom: "var(--base)" }}>
      <Button buttonStyle="secondary" size="small" margin={false} disabled={!enabled || busy} onClick={generate}>
        {busy ? `Writing ${label}...` : `Write ${label} with AI`}
      </Button>
      <p className="field-description" aria-live="polite">
        {message ??
          (enabled
            ? `Drafts the ${fields} below from the images and details entered so far. Replaces the current ${fields}.`
            : "Add an image or product details to enable.")}
      </p>
    </div>
  );
}
