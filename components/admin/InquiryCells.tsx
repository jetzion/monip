import type { DefaultCellComponentProps } from "payload";

/** The product an inquiry was about, or "General inquiry" when there was none. */
export function InquiryProductCell({ cellData }: DefaultCellComponentProps) {
  if (typeof cellData === "string" && cellData) return <span>{cellData}</span>;
  return <span className="inquiry-general">General inquiry</span>;
}

const EMAIL_LABELS: Record<string, string> = { sent: "Sent", failed: "Failed", pending: "Pending" };

/** Whether the notification email was accepted: sent green, failed red, pending grey. */
export function EmailStatusCell({ cellData }: DefaultCellComponentProps) {
  const status = typeof cellData === "string" ? cellData : "pending";
  return <span className={`status-pill status-pill--${status}`}>{EMAIL_LABELS[status] ?? status}</span>;
}
