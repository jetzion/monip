/**
 * Stands in for OpenRouter in the e2e tests (playwright.config.ts), so no test calls the
 * real AI. Reads every receipt photo as the same meal and cannot read PDFs. As the product
 * manager for concepts, it asks for the size, then is satisfied; "fail" makes it unavailable,
 * and it repeats in its reply, and in the specification it drafts, what it was sent (and any "E2E-" words of its instructions). Anything else is unavailable.
 */
import { createServer } from "node:http";

const MEAL = {
  merchant: "Ocean Grill",
  date: "2026-12-18",
  currency: "USD",
  total: 47.13,
  category: "travelMeal",
  items: [
    { description: "Grilled fish", amount: 40.13 },
    { description: "Tip", amount: 7 },
  ],
};
const UNREADABLE = { merchant: null, date: null, currency: null, total: null, category: null, items: [] };

const PICTURE = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

const words = ({ content }) => (Array.isArray(content) ? content.map((part) => part.text ?? `[${part.type}]`).join("\n") : content);

/** The test's own words in the instructions, so a test sees which ones were used. */
const marks = (messages) => (messages[0].content.match(/E2E-\w+/g) ?? []).join(" ");

function discovery(messages) {
  const sent = messages.slice(1).map(words).join("\n---\n");
  const last = words(messages.at(-1));
  if (last === "fail") return null;
  const isAnswered = messages.length > 2;
  return {
    reply: `${isAnswered ? "Thank you. This looks ready." : "What size is it?"}\n\nSENT:\n${sent}${marks(messages)}`,
    decisions: [{ kind: "decision", text: "It is a bag." }, ...(isAnswered ? [{ kind: "decision", text: last.slice(0, 100) }] : [])],
    openItems: isAnswered ? [{ text: "Exact color code", blocking: false, askedOf: "supplier" }] : [{ text: "Size of the bag", blocking: true, askedOf: "salesperson" }],
    imageIdea: isAnswered ? "" : "The bag with its handles up.",
    ready: isAnswered,
  };
}

/** The specification repeats the last request, which holds the drafts it was sent. */
const specification = (messages) => ({
  changes: "A wider lid.",
  sections: [
    { title: "Purpose", text: "A bag for shopping." },
    { title: "Sent", text: messages.slice(1).map(words).join("\n---\n") + marks(messages) },
  ],
  readiness: "The supplier must confirm the color.",
});

createServer(async (request, response) => {
  if (request.method === "GET") return response.end("ok");
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = JSON.parse(Buffer.concat(chunks).toString());
  const reply = (content) => {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ model: "fake", choices: [{ message: { content: JSON.stringify(content) } }] }));
  };
  if (request.url.endsWith("/images")) {
    if (body.prompt.includes("What to show: fail") || body.provider?.zdr !== true) return response.writeHead(503).end();
    response.writeHead(200, { "Content-Type": "application/json" });
    return response.end(JSON.stringify({ data: [{ b64_json: PICTURE, media_type: "image/png" }] }));
  }
  const asked = body.response_format?.json_schema?.name;
  if (asked === "concept_discovery") {
    const answer = discovery(body.messages);
    return answer ? reply(answer) : response.writeHead(503).end();
  }
  if (asked === "concept_specification") return reply(specification(body.messages));
  if (asked !== "receipt") return response.writeHead(503).end();
  const isPdf = body.messages.some(({ content }) => Array.isArray(content) && content.some((part) => part.type === "file"));
  reply(isPdf ? UNREADABLE : MEAL);
}).listen(Number(process.argv[2]));
