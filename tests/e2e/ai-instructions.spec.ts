import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// e2e-prompts-admin@example.com is the prompt owner in these tests (playwright.config.ts).
const OWNER = "e2e-prompts-admin@example.com";
const OTHER_ADMIN = "e2e-prompts-other@example.com";
const PASSWORD = randomBytes(12).toString("hex");
const GLOBAL = "/api/globals/ai-instructions";
const PAGE = "/admin/globals/ai-instructions";
const BACKUP = join(tmpdir(), `ai-instructions-${process.pid}.json`);

const script = (name: string, ...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", `scripts/${name}.ts`, ...args], { stdio: "pipe", env: { ...process.env, E2E_USER_SET: "prompts" } });

type Headers = Record<string, string>;
let owner: Headers;
let other: Headers;
let ownerId: number;

const signIn = async (request: APIRequestContext, email: string) => {
  const response = await request.post("/api/users/login", { data: { email, password: PASSWORD } });
  const { token, user } = (await response.json()) as { token: string; user: { id: number } };
  return { headers: { Authorization: `JWT ${token}` }, id: user.id };
};

const login = async (page: Page, email: string) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");
};

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  // Two scripts start here, while other specs start theirs.
  test.setTimeout(60_000);
  script("e2e-ai-instructions", "save", BACKUP);
  script("e2e-users", "create", PASSWORD);
  ({ headers: owner, id: ownerId } = await signIn(request, OWNER));
  const created = await request.post("/api/users", { headers: owner, data: { email: OTHER_ADMIN, password: PASSWORD, role: "admin" } });
  expect(created.ok(), await created.text()).toBe(true);
  ({ headers: other } = await signIn(request, OTHER_ADMIN));
});

test.afterAll(async ({ request }) => {
  await request.delete(`/api/users?where[email][equals]=${OTHER_ADMIN}`, { headers: owner });
  script("e2e-ai-instructions", "restore", BACKUP);
  script("e2e-users", "delete");
});

test("nobody but the owner sees or changes the instructions, not even another admin", async ({ page, playwright, baseURL, request }) => {
  const visitor = await playwright.request.newContext({ baseURL });
  const people: [string, Headers][] = [["visitor", {}], ["another admin", other]];
  for (const role of ["supervisor", "trainer", "employee", "editor"]) people.push([role, (await signIn(visitor, `e2e-prompts-${role}@example.com`)).headers]);
  const fresh = await playwright.request.newContext({ baseURL });
  for (const [who, headers] of people) {
    for (const path of [GLOBAL, `${GLOBAL}/versions`]) expect((await fresh.get(path, { headers })).status(), `${who} ${path}`).toBe(403);
    expect((await fresh.post(GLOBAL, { headers, data: { questions: "Taken", note: "E2E-taken" } })).status(), who).toBe(403);
    expect((await fresh.post(`${GLOBAL}/try`, { headers, data: { name: "questions", text: "Taken", concept: 1 } })).status(), who).toBe(403);
  }
  await visitor.dispose();
  await fresh.dispose();
  expect((await request.get(GLOBAL, { headers: owner })).status()).toBe(200);

  await login(page, OTHER_ADMIN);
  await expect(page.locator("#nav-product-concepts")).toBeVisible();
  await expect(page.locator("#nav-global-ai-instructions")).toHaveCount(0);
  await page.goto(PAGE);
  await expect(page.locator("#field-questions")).toHaveCount(0);
  await expect(page.getByText("manufacturing requirements lead")).toHaveCount(0);
});

test("another admin cannot take over the owner's account", async ({ request }) => {
  const account = `/api/users/${ownerId}`;
  for (const data of [{ password: "taken-over" }, { email: "e2e-prompts-new@example.com" }, { role: "editor" }]) {
    expect((await request.patch(account, { headers: other, data })).ok(), JSON.stringify(data)).toBe(false);
  }
  await request.patch(`/api/users?where[email][equals]=${OWNER}`, { headers: other, data: { password: "taken-over" } });
  expect((await request.delete(account, { headers: other })).ok()).toBe(false);
  await request.delete(`/api/users?where[email][equals]=${OWNER}`, { headers: other });
  expect((await signIn(request, OWNER)).id).toBe(ownerId);
  // Other accounts are managed as before.
  const editor = `/api/users?where[email][equals]=e2e-prompts-editor@example.com`;
  expect(((await (await request.patch(editor, { headers: other, data: { title: "Editor" } })).json()) as { docs: unknown[] }).docs).toHaveLength(1);
});

test("the owner changes the instructions, the AI uses them, and an old version can be restored", async ({ page, request }) => {
  test.setTimeout(60_000);
  // Wide enough for the menu to stay open.
  await page.setViewportSize({ width: 1600, height: 1000 });
  await login(page, OWNER);
  await page.locator("#nav-global-ai-instructions").click();
  const questions = page.locator("#field-questions");
  await expect(questions).toHaveValue(/manufacturing requirements lead/);
  await page.getByText("Fixed rules, always added after the text above").first().click();
  await expect(page.getByText("Answer only with the JSON asked for.").first()).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include(".global-edit--ai-instructions").analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);

  const save = page.getByRole("button", { name: "Save", exact: true });
  const saved = () => page.waitForResponse((response) => response.url().includes(GLOBAL) && response.request().method() === "POST");
  await questions.fill("You are a product manager. E2E-first");
  let response = saved();
  await save.click();
  expect((await response).status()).toBe(400);
  await expect(page.getByText("Write what you changed and why, then save again.")).toBeVisible();
  for (const mark of ["E2E-first", "E2E-second"]) {
    await page.locator("#field-note").fill(`${mark} note`);
    await questions.fill(`You are a product manager. ${mark}`);
    response = saved();
    await save.click();
    expect((await response).status()).toBe(200);
  }

  const ask = async () => {
    const { doc } = (await (await request.post("/api/product-concepts", { headers: owner, data: { name: "E2E prompt", description: "A bag." } })).json()) as { doc: { id: number } };
    const url = `/api/product-concepts/${doc.id}`;
    const started = await request.post(`${url}/start-review`, { headers: owner });
    expect(started.ok(), await started.text()).toBe(true);
    await request.post(`${url}/discuss`, { headers: owner, data: {} });
    const concept = (await (await request.get(url, { headers: owner })).json()) as { conversation: { text: string }[] };
    return concept.conversation.at(-1)?.text;
  };
  expect(await ask()).toContain("E2E-second");

  const { docs } = (await (await request.get(`${GLOBAL}/versions?sort=-createdAt`, { headers: owner })).json()) as { docs: { id: number; version: { note: string } }[] };
  const first = docs.find(({ version }) => version.note === "E2E-first note")!;
  expect((await request.post(`${GLOBAL}/versions/${first.id}`, { headers: other })).status()).toBe(403);
  await page.goto(`${PAGE}/versions/${first.id}`);
  await page.getByRole("button", { name: /Restore/ }).first().click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(questions).toHaveValue("You are a product manager. E2E-first");
  expect(await ask()).toContain("E2E-first");

  await page.locator("#field-note").fill("E2E-back to the original");
  await questions.fill("");
  response = saved();
  await save.click();
  expect((await response).status()).toBe(200);
  await page.reload();
  await expect(questions).toHaveValue(/manufacturing requirements lead/);
});

test("the owner compares unsaved instructions with the saved ones, and nothing is saved", async ({ page, request }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  const name = "E2E trial";
  const { doc } = (await (await request.post("/api/product-concepts", { headers: owner, data: { name, description: "A bag." } })).json()) as { doc: { id: number } };
  const url = `/api/product-concepts/${doc.id}`;
  await request.post(`${url}/start-review`, { headers: owner });
  await request.post(`${url}/discuss`, { headers: owner, data: {} });
  const state = async () => [await (await request.get(`${url}?depth=0`, { headers: owner })).text(), await (await request.get(GLOBAL, { headers: owner })).text()];
  const before = await state();

  await login(page, OWNER);
  await page.goto(PAGE);
  for (const [field, title, answer] of [
    ["questions", "The AI replies again", "What size is it?"],
    ["specification", "The AI drafts", "A bag for shopping."],
  ]) {
    const trial = page.locator(".try-instructions", { hasText: title });
    const compare = trial.getByRole("button", { name: "Compare answers" });
    await expect(compare).toBeDisabled();
    await trial.getByLabel("Concept").selectOption({ label: name });
    await compare.click();
    await expect(trial.getByRole("alert")).toHaveText("This text is the same as the saved one. Change it first.");
    await page.locator(`#field-${field}`).fill(`Be brief. E2E-draft_${field}`);
    await compare.click();
    const saved = trial.locator(".try-instructions__answers > div", { hasText: "With the saved text" });
    const changed = trial.locator(".try-instructions__answers > div", { hasText: "With your changes" });
    await expect(changed).toContainText(`E2E-draft_${field}`);
    await expect(changed).toContainText(answer);
    await expect(saved).toContainText(answer);
    await expect(saved).not.toContainText("E2E-draft");
  }
  const { violations } = await new AxeBuilder({ page }).include(".global-edit--ai-instructions").analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
  if (process.env.SHOT) await page.locator(".try-instructions").first().screenshot({ path: process.env.SHOT });
  expect(await state()).toEqual(before);
});
