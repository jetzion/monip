"use client";

import { FieldDescription, useFormFields } from "@payloadcms/ui";

const ROLES: Record<string, string> = {
  admin: "Manages everything, including users.",
  editor: "Manages website content.",
  trainer: "Schedules their own training and claims expenses.",
  supervisor: "Schedules all trainers and reviews expenses.",
  employee: "Claims expenses only.",
};

/** Under Role on the user page: what the chosen role does. */
export function RoleDescription({ path }: { path: string }) {
  const role = useFormFields(([fields]) => fields[path]?.value);
  return <FieldDescription path={path} description={ROLES[String(role)]} />;
}
