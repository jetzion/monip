"use client";

import { TextField, useField, useFormFields } from "@payloadcms/ui";
import type { TextFieldClientComponent } from "payload";
import { useEffect, useRef } from "react";

import { toSlug } from "@/lib/slug";

/**
 * Slug field that follows the Name field as the editor types. Once the
 * editor changes the slug to something else, it is left alone.
 */
export const SlugField: TextFieldClientComponent = (props) => {
  const { value, setValue } = useField<string>({ path: props.path });
  const name = useFormFields(([fields]) => fields.name?.value);
  const previousName = useRef(name);

  useEffect(() => {
    if (typeof name !== "string" || name === previousName.current) return;
    const before = typeof previousName.current === "string" ? previousName.current : "";
    previousName.current = name;
    if (!value || value === toSlug(before)) setValue(toSlug(name));
    // Only a change of name should update the slug, not each slug keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  return <TextField {...props} />;
};
