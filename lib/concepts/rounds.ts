/** The conversation in rounds, newest first: each question from the AI with the answers that followed it. */
export function rounds<T extends { from: string }>(messages: T[]): T[][] {
  const result: T[][] = [];
  for (const message of messages) {
    if (message.from === "ai" || !result.length) result.push([message]);
    else result.at(-1)!.push(message);
  }
  return result.reverse();
}
