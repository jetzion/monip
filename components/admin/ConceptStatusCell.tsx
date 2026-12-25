import type { DefaultCellComponentProps } from "payload";

import { statusLabel } from "@/lib/concepts/options";

/** A concept's status in the list, as a coloured pill. */
export function ConceptStatusCell({ cellData }: DefaultCellComponentProps) {
  const status = typeof cellData === "string" ? cellData : "draft";
  return <span className={`status-pill status-pill--${status}`}>{statusLabel(status)}</span>;
}
