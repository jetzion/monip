/** The conversation in rounds, newest first: each question from the AI with the answers that followed it. */
export function rounds<T extends { from: string }>(messages: T[]): T[][] {
  const result: T[][] = [];
  for (const message of messages) {
    if (message.from === "ai" || !result.length) result.push([message]);
    else result.at(-1)!.push(message);
  }
  return result.reverse();
}

/** The first question in a message, to recognize it by; its first words when it asks nothing. */
export function questionIn(text: string): string {
  const found = text.match(/[^\n.?!]*\?/)?.[0].replace(/^[\s\d)-]+/, "") || text.trim().split("\n")[0];
  return found.length > 90 ? `${found.slice(0, 90).trimEnd()}...` : found;
}
