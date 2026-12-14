import type { Metadata } from "next";

import { fitSummary, SEO_DESCRIPTION_MAX_LENGTH } from "./describe/product-description";

/**
 * Site-wide Open Graph defaults. Next.js replaces (not merges) `openGraph`
 * per page, so pages that set their own must spread these in.
 */
export const baseOpenGraph = {
  type: "website",
  siteName: "MONIP Group",
  locale: "en_US",
} satisfies Metadata["openGraph"];

/**
 * A meta description from longer text: whole sentences within `maxLength`, or,
 * when the first sentence is already too long, its words up to the limit and "…".
 */
export function fitDescription(text: string, maxLength = SEO_DESCRIPTION_MAX_LENGTH): string {
  const sentences = fitSummary(text, maxLength);
  if (sentences) return sentences;
  const cut = text.replace(/\s+/g, " ").trim().slice(0, maxLength);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:]+$/, "")}…`;
}
