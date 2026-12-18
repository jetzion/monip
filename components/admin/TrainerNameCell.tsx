"use client";

import { DefaultCell } from "@payloadcms/ui";
import type { DefaultCellComponentProps } from "payload";

import { initialsOf, initialsStyle, trainerColor } from "@/lib/admin/initials";

/**
 * A trainer's First name in the list with their initials badge in their
 * Colour (or an automatic one from their id), as on the calendar and report. Payload's own cell keeps
 * the link to the trainer.
 */
export function TrainerNameCell(props: DefaultCellComponentProps) {
  const row = props.rowData as { id: number; firstName?: string | null; lastName?: string | null; color?: string | null };
  return (
    <span className="trainer-cell">
      <span className="trainer-cell__initials" aria-hidden="true" style={initialsStyle(trainerColor(row.id, row.color))}>
        {initialsOf(row.firstName, row.lastName)}
      </span>
      <DefaultCell {...props} />
    </span>
  );
}
