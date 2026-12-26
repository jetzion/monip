
import { defineConfig } from "@playwright/test";

const PORT = 3100;
/** A stand-in for OpenRouter: no test calls the real AI (nor Firecrawl, whose key is left empty). */
const AI_PORT = 3199;

// Both save the one Home record; side by side, one can write back the other's old values.
const HOME_SPECS = /(hero-background|home-process)\.spec\.ts/;

/**
 * E2E tests run against a production build and the local Docker database.
 * A production server can run alongside a developer's `pnpm dev`.
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: "chrome",
  },
  // Training preferences are one shared setting that Schedule training and the
  // planner read, so that spec runs alone after the others.
  projects: [
    { name: "main", testIgnore: [/training-preferences\.spec\.ts/, HOME_SPECS], teardown: "preferences" },
    { name: "home", testMatch: HOME_SPECS, workers: 1 },
    { name: "preferences", testMatch: /training-preferences\.spec\.ts/ },
  ],
  webServer: [
    { command: `node tests/e2e/fake-openrouter.mjs ${AI_PORT}`, url: `http://localhost:${AI_PORT}` },
    {
      command: `pnpm build && pnpm start --port ${PORT}`,
      url: `http://localhost:${PORT}/products`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: { OPENROUTER_BASE_URL: `http://localhost:${AI_PORT}`, OPENROUTER_API_KEY: "e2e", OPENROUTER_MODEL: "fake", FIRECRAWL_API_KEY: "", AI_PROMPT_OWNER_EMAIL: "e2e-prompts-admin@example.com" },
    },
  ],
});
