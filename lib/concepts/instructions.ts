import type { PayloadRequest } from "payload";

import { DISCOVERY_FIXED, DISCOVERY_GUIDE } from "./prompt";
import { SPEC_FIXED, SPEC_GUIDE } from "./spec-prompt";

/** Each set of instructions: the original text of the part its owner edits, and the rules that always follow it. */
export const INSTRUCTIONS = {
  questions: { original: DISCOVERY_GUIDE, fixed: DISCOVERY_FIXED },
  specification: { original: SPEC_GUIDE, fixed: SPEC_FIXED },
} as const;

export type InstructionsName = keyof typeof INSTRUCTIONS;

/** The longest text the owner can save or try. */
export const MAX_INSTRUCTIONS = 20_000;

/** What the AI is told: the owner's text (the original when there is none), then the fixed rules. */
export const fullInstructions = (name: InstructionsName, text: string | null | undefined) =>
  `${(text?.trim() || INSTRUCTIONS[name].original).trim()}\n\n${INSTRUCTIONS[name].fixed}`;

/** The saved instructions. */
export async function instructionsFor(name: InstructionsName, req: PayloadRequest): Promise<string> {
  const saved = await req.payload.findGlobal({ slug: "ai-instructions", depth: 0, req, overrideAccess: true });
  return fullInstructions(name, saved[name]);
}
