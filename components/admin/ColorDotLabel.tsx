import type { ReactNode } from "react";

type Labelled = { label?: unknown; color?: unknown };

/**
 * react-select's formatOptionLabel: a dot in the option's colour before its
 * label, in the menu and the chosen value. Payload's ReactSelect passes extra
 * props through to react-select; spread `colorDotProps` onto it.
 */
function formatOptionLabel(option: Labelled): ReactNode {
  const label = String(option.label ?? "");
  if (typeof option.color !== "string") return label;
  return (
    <span className="color-dot-label">
      <span className="color-dot-label__dot" aria-hidden="true" style={{ background: option.color }} />
      {label}
    </span>
  );
}

export const colorDotProps = { formatOptionLabel };
