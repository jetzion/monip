import type { PayloadRequest } from "payload";

import { DISCOVERY_FIXED, DISCOVERY_GUIDE } from "./prompt";
import { SPEC_FIXED, SPEC_GUIDE } from "./spec-prompt";

/** Each set of instructions: the original text of the part its owner edits, and the rules that always follow it. */
export const INSTRUCTIONS = {
  questions: { original: DISCOVERY_GUIDE, fixed: DISCOVERY_FIXED },
  specification: { original: SPEC_GUIDE, fixed: SPEC_FIXED },
} as const;

export type InstructionsName = keyof typeof INSTRUCTIONS;

/** What the AI is told: the saved instructions (the original ones while none are saved), then the fixed rules. */
export async function instructionsFor(name: InstructionsName, req: PayloadRequest): Promise<string> {
  const saved = await req.payload.findGlobal({ slug: "ai-instructions", depth: 0, req, overrideAccess: true });
  return `${(saved[name] ?? INSTRUCTIONS[name].original).trim()}\n\n${INSTRUCTIONS[name].fixed}`;
}
