/**
 * Stands in for OpenRouter in the e2e tests (playwright.config.ts), so no test calls the
 * real AI. Reads every receipt photo as the same meal and cannot read PDFs; anything else
 * is unavailable.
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

createServer(async (request, response) => {
  if (request.method === "GET") return response.end("ok");
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = JSON.parse(Buffer.concat(chunks).toString());
  if (body.response_format?.json_schema?.name !== "receipt") return response.writeHead(503).end();
  const isPdf = body.messages.some(({ content }) => Array.isArray(content) && content.some((part) => part.type === "file"));
  response.writeHead(200, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ model: "fake", choices: [{ message: { content: JSON.stringify(isPdf ? UNREADABLE : MEAL) } }] }));
}).listen(Number(process.argv[2]));
