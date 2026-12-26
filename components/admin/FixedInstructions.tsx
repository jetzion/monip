import type { UIFieldServerProps } from "payload";

import { isPromptOwner } from "@/access/prompt-owner";
import { INSTRUCTIONS, type InstructionsName } from "@/lib/concepts/instructions";

/** The rules that always follow the editable instructions, to read only. */
export function FixedInstructions({ name, user }: UIFieldServerProps & { name: InstructionsName }) {
  if (!isPromptOwner(user)) return null;
  return (
    <details className="fixed-instructions">
      <summary>Fixed rules, always added after the text above</summary>
      <p>The app relies on these, so they can only be changed in the code.</p>
      <pre>{INSTRUCTIONS[name].fixed}</pre>
    </details>
  );
}
