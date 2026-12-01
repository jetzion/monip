"use client";

import { Button, TextField, useConfig, useField } from "@payloadcms/ui";
import type { TextFieldClientComponent } from "payload";
import { useState } from "react";

import { toLowerKeepingNames } from "@/lib/text-case";

/** Client names (e.g. "Celebrity X Cruises"), which keep their capitals. */
async function knownNames(api: string): Promise<string[]> {
  const response = await fetch(`${api}/clients?limit=500&depth=0&draft=true&select[name]=true`, { credentials: "include" });
  if (!response.ok) return [];
  const { docs } = (await response.json()) as { docs: { name?: string }[] };
  return docs.map((doc) => doc.name ?? "");
}

/**
 * Product Name with a "To lower" button: lower-cases the name except the first
 * letter of each sentence, acronyms, and client names. The editor can still edit it after.
 */
export const NameField: TextFieldClientComponent = (props) => {
  const { value, setValue } = useField<string>({ path: props.path });
  const { config } = useConfig();
  const [busy, setBusy] = useState(false);

  async function lower() {
    if (!value) return;
    setBusy(true);
    try {
      setValue(toLowerKeepingNames(value, await knownNames(`${config.serverURL}${config.routes.api}`)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: "var(--base)" }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <TextField {...props} />
      </div>
      {/* Centres the 32px button on the 40px input. */}
      <div style={{ marginBottom: 4 }}>
        <Button buttonStyle="secondary" size="medium" margin={false} disabled={!value || busy} onClick={lower}>
          To lower
        </Button>
      </div>
    </div>
  );
};
