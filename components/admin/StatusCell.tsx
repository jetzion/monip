import type { DefaultCellComponentProps } from "payload";

const LABELS: Record<string, string> = {
  published: "Published",
  draft: "Draft",
  changed: "Unpublished changes",
};

/** A document's status in a list as a coloured pill: published green, draft grey, unpublished changes amber. */
export function StatusCell({ cellData }: DefaultCellComponentProps) {
  const status = typeof cellData === "string" ? cellData : "draft";
  return <span className={`status-pill status-pill--${status}`}>{LABELS[status] ?? status}</span>;
}
