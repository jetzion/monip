/**
 * Keeps the AI instructions safe while the e2e tests change them (local only):
 * `save <file>` writes them to a file; `restore <file>` puts them back and removes the tests' versions.
 */
import { readFileSync, writeFileSync } from "node:fs";

import config from "@payload-config";
import { getPayload } from "payload";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to change the AI instructions in production.");

const [action, file] = process.argv.slice(2);
const slug = "ai-instructions";
const payload = await getPayload({ config });

if (action === "save") {
  const { note = null, questions = null, specification = null } = await payload.db.findGlobal({ slug });
  writeFileSync(file, JSON.stringify({ note, questions, specification }));
} else {
  await payload.db.updateGlobal({ slug, data: JSON.parse(readFileSync(file, "utf8")) });
  await payload.db.deleteVersions({ globalSlug: slug, where: { "version.note": { like: "E2E-" } } });
}
process.exit(0);
