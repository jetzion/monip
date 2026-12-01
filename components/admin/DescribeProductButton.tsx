"use client";

import { Button, useAllFormFields, useConfig, useForm } from "@payloadcms/ui";
import { useState } from "react";

import { hasDescribeInput, type DescribeRequest, type DescribeTarget } from "@/lib/describe/product-description";
import type { Product } from "@/payload-types";

const id = (value: unknown) => (typeof value === "number" ? value : null);

/** Picks the fields the AI needs from the current, possibly unsaved, form data. */
function describeRequest(data: Partial<Product>, target: DescribeTarget): DescribeRequest {
  const gallery = Array.isArray(data.gallery) ? data.gallery.map(id) : [];
  return {
    target,
    name: data.name,
    aiInstructions: data.aiInstructions ?? undefined,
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

const FIELD_LABELS: Record<DescribeTarget, string> = { description: "Description", summary: "Summary" };

/**
 * Admin button that asks the AI to draft the Description or the Summary
 * (`target`, set with clientProps) from the entered images and data. It
 * replaces that field in the form only; the editor reviews it and saves as usual.
 */
export function DescribeProductButton({ target = "description" }: { target?: DescribeTarget }) {
  useAllFormFields();
  const { getData, dispatchFields, setModified } = useForm();
  const { config } = useConfig();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const field = FIELD_LABELS[target];
  const word = field.toLowerCase();
  const request = describeRequest(getData() as Partial<Product>, target);
  const enabled = hasDescribeInput(request, request.imageIds.length) || request.categoryId !== null;
  const failed = `The ${word} could not be written. Please try again.`;

  async function generate() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`${config.serverURL}${config.routes.api}/products/describe`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const body = (await response.json()) as { value?: unknown; error?: string };
      if (!response.ok || !body.value) {
        setMessage(body.error ?? failed);
        return;
      }
      dispatchFields({ type: "UPDATE", path: target, value: body.value, initialValue: body.value });
      setModified(true);
      setMessage(`${field} written. Review it, then save.`);
    } catch {
      setMessage(failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginBottom: "var(--base)" }}>
      <Button buttonStyle="secondary" size="small" margin={false} disabled={!enabled || busy} onClick={generate}>
        {busy ? `Writing ${word}...` : `Write ${word} with AI`}
      </Button>
      <p className="field-description" aria-live="polite">
        {message ??
          (enabled
            ? `Drafts the ${field} below from the images and details entered so far. Replaces the current ${field}.`
            : "Add an image or product details to enable.")}
      </p>
    </div>
  );
}
