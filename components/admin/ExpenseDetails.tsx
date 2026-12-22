"use client";

import { Button } from "@payloadcms/ui";
import { useState, type ReactNode } from "react";

import type { SessionOption } from "@/lib/expenses/sessions";

import { ExpenseDetailsForm, type DetailsForm } from "./ExpenseDetailsForm";

type Props = { reportId: number; form: DetailsForm; sessions: SessionOption[]; canEdit: boolean; reportsPath: string; children: ReactNode };

/** The report's details, with a button to change them. */
export function ExpenseDetails({ reportId, form, sessions, canEdit, reportsPath, children }: Props) {
  const [editing, setEditing] = useState(false);
  if (editing) return <ExpenseDetailsForm reportId={reportId} initial={form} sessions={sessions} reportsPath={reportsPath} onDone={() => setEditing(false)} />;
  return (
    <div className="training-details">
      {children}
      {canEdit && (
        <Button buttonStyle="secondary" size="medium" onClick={() => setEditing(true)}>
          Edit details
        </Button>
      )}
    </div>
  );
}
