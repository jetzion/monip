const WORD = /[\p{L}\p{N}'’&]+/gu;
const NOT_WORD_BEFORE = "(?<![\\p{L}\\p{N}])";
const NOT_WORD_AFTER = "(?![\\p{L}\\p{N}])";

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Words kept as typed: ones with digits (18K, 3D), and acronyms of 2 to 4 capitals (USB, RFID) in mixed-case text. */
function keepsCase(word: string, mixedCase: boolean) {
  if (/\p{N}/u.test(word)) return true;
  return mixedCase && /^[\p{Lu}&]{2,4}$/u.test(word);
}

/**
 * Lower-cases `text` except acronyms, the known `names` (written as given, e.g.
 * "Celebrity X Cruises"), and the first letter of each sentence.
 */
export function toLowerKeepingNames(text: string, names: string[] = []): string {
  const mixedCase = /\p{Ll}/u.test(text);
  let result = text.replace(WORD, (word) => (keepsCase(word, mixedCase) ? word : word.toLowerCase()));

  const known = [...new Set(names.map((name) => name.trim()).filter(Boolean))].sort((a, b) => b.length - a.length);
  for (const name of known) {
    result = result.replace(new RegExp(`${NOT_WORD_BEFORE}${escape(name)}${NOT_WORD_AFTER}`, "giu"), name);
  }

  return result.replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_match, before: string, letter: string) => before + letter.toUpperCase());
}
