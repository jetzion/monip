import type { ContentPart } from "../chat/openrouter";
import { siteUrl } from "../site";

/** Takes reference pictures, and its provider keeps nothing (openrouter.ai/api/v1/endpoints/zdr, 2026-12-25). */
const MODEL = "google/gemini-nano-banana-3";
const TIMEOUT_MS = 120_000;

/** One picture from OpenRouter's Image API, or null when there is none. Server-only: reads OPENROUTER_API_KEY. */
export async function drawPicture(prompt: string, references: ContentPart[]): Promise<Buffer | null> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;
  try {
    // OPENROUTER_BASE_URL is set only by the e2e tests, to a stand-in.
    const response = await fetch(`${process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1"}/images`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "HTTP-Referer": siteUrl(), "X-OpenRouter-Title": "MONIP Group website" },
      body: JSON.stringify({
        model: MODEL,
        prompt,
        ...(references.length > 0 && { input_references: references }),
        // Only providers that neither store nor train on what they are sent.
        provider: { data_collection: "deny", zdr: true },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error(`OpenRouter images returned HTTP ${response.status}`);
      return null;
    }
    const { data } = (await response.json()) as { data?: { b64_json?: string }[] };
    return data?.[0]?.b64_json ? Buffer.from(data[0].b64_json, "base64") : null;
  } catch (error) {
    console.error("OpenRouter image request failed:", error instanceof Error ? error.name : "unknown");
    return null;
  }
}
