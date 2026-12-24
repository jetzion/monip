"use client";

import { FieldDescription, FieldError, FieldLabel, ReactSelect, useField } from "@payloadcms/ui";
import { mergeFieldStyles } from "@payloadcms/ui/shared";
import type { TextFieldClientComponent } from "payload";
import { useMemo } from "react";

import { timeZoneOptions } from "@/lib/time-zones";

/**
 * A text field holding a time zone name ("Europe/London"), chosen from a searchable list of
 * every zone with its UTC offset and major cities. Typing a city (Miami, Delhi) finds its zone.
 * A saved zone missing from the list (an old spelling) is still shown.
 */
export const TimeZoneField: TextFieldClientComponent = ({ field, path, readOnly }) => {
  const { value, setValue, disabled, showError, errorMessage } = useField<string | null>({ path });
  const options = useMemo(() => timeZoneOptions(new Date()), []);
  const listed = options.find((option) => option.value === value);
  const selected = listed ?? (value ? { value, label: value } : undefined);
  const id = `field-${path.replace(/\./g, "__")}`;

  return (
    <div className={`field-type select time-zone-field${showError ? " error" : ""}`} style={mergeFieldStyles(field)}>
      <FieldLabel htmlFor={id} label={field.label} path={path} required={field.required} />
      <div className="field-type__wrap">
        <FieldError path={path} message={errorMessage} showError={showError} />
        <ReactSelect
          inputId={id}
          isClearable
          isSearchable
          disabled={Boolean(readOnly || disabled)}
          placeholder="Search a city or time zone"
          options={options}
          value={selected}
          onChange={(option) => setValue(Array.isArray(option) ? null : (option?.value as string | undefined) ?? null)}
        />
      </div>
      <FieldDescription description={field.admin?.description as string | undefined} path={path} />
    </div>
  );
};
