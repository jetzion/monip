"use client";

import { FieldDescription, FieldLabel, useField } from "@payloadcms/ui";
import type { SelectFieldClientComponent } from "payload";

import { TRAINER_COLOR_OPTIONS } from "@/lib/admin/initials";

/**
 * The trainer Color field as colour patches: one round patch per trainer
 * colour, plus Automatic (no colour saved). Read-only for trainers.
 */
export const ColorSwatchField: SelectFieldClientComponent = ({ field, path, readOnly }) => {
  const { value, setValue, disabled } = useField<string | null>({ path });
  const locked = Boolean(readOnly || disabled);
  const choices = [{ value: "", label: "Automatic", hex: null }, ...TRAINER_COLOR_OPTIONS];

  return (
    <fieldset className="field-type color-swatch-field">
      <legend>
        <FieldLabel as="span" label={field.label} path={path} />
      </legend>
      <div className="color-swatch-field__patches">
        {choices.map((choice) => (
          <label key={choice.value} className="color-swatch-field__choice" title={choice.label}>
            <input
              type="radio"
              name={path}
              value={choice.value}
              disabled={locked}
              checked={(value ?? "") === choice.value}
              onChange={() => setValue(choice.value || null)}
            />
            {choice.hex ? (
              <span className="color-swatch-field__patch" style={{ background: choice.hex }} />
            ) : (
              <span className="color-swatch-field__patch color-swatch-field__patch--automatic" />
            )}
            <span className="color-swatch-field__name">{choice.label}</span>
          </label>
        ))}
      </div>
      <FieldDescription description={field.admin?.description as string | undefined} path={path} />
    </fieldset>
  );
};
