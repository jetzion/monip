import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

import { expect, test, type APIRequestContext } from "@playwright/test";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "profile";
const ADMIN = `e2e-${USER_SET}-admin@example.com`;
const EDITOR = `e2e-${USER_SET}-editor@example.com`;
const PASSWORD = randomBytes(12).toString("hex");
const JPEG = readFileSync("public/hero/decoration-poster.jpg");

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

const login = (request: APIRequestContext, email: string) => request.post("/api/users/login", { data: { email, password: PASSWORD } });
const tokenOf = async (request: APIRequestContext, email: string) => ((await (await login(request, email)).json()) as { token: string }).token;
const jwt = (token: string) => ({ Authorization: `JWT ${token}` });
const idOf = async (request: APIRequestContext, email: string) =>
  ((await (await request.get(`/api/users?where[email][equals]=${email}&depth=0`, { headers: admin })).json()) as { docs: { id: number }[] }).docs[0].id;

let admin: Record<string, string>;
let adminId: number;
let editorId: number;

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  users("create", PASSWORD);
  admin = jwt(await tokenOf(request, ADMIN));
  adminId = await idOf(request, ADMIN);
  editorId = await idOf(request, EDITOR);
});

test.afterAll(async ({ request }) => {
  await request.patch(`/api/users/${adminId}`, { headers: admin, data: { photo: null } });
  await request.delete(`/api/profile-photos?where[owner][equals]=${adminId}`, { headers: admin });
  users("delete");
});

test("turning an account off blocks sign-in and signs the person out", async ({ request }) => {
  const editor = jwt(await tokenOf(request, EDITOR));
  expect(((await (await request.get("/api/users/me", { headers: editor })).json()) as { user: unknown }).user).not.toBeNull();

  expect((await request.patch(`/api/users/${editorId}`, { headers: admin, data: { active: false } })).ok()).toBe(true);
  // The editor's existing session no longer works, and a new sign-in is refused.
  expect(((await (await request.get("/api/users/me", { headers: editor })).json()) as { user: unknown }).user).toBeNull();
  const refused = await login(request, EDITOR);
  expect(refused.status()).toBe(401);
  expect(JSON.stringify(await refused.json())).toContain("This account is turned off.");

  expect((await request.patch(`/api/users/${editorId}`, { headers: admin, data: { active: true } })).ok()).toBe(true);
  expect((await login(request, EDITOR)).ok()).toBe(true);
});

test("nobody can turn off their own account", async ({ request }) => {
  const response = await request.patch(`/api/users/${adminId}`, { headers: admin, data: { active: false } });
  expect(response.status()).toBe(400);
  expect(JSON.stringify(await response.json())).toContain("You cannot turn off your own account.");
});

test("admin notes and Active are for admins only", async ({ request }) => {
  await request.patch(`/api/users/${editorId}`, { headers: admin, data: { adminNotes: "Prefers mornings." } });
  const editor = jwt(await tokenOf(request, EDITOR));
  const own = (await (await request.get(`/api/users/${editorId}`, { headers: editor })).json()) as Record<string, unknown>;
  expect(own.adminNotes).toBeUndefined();
  // Field access ignores the editor's attempts to change admin-only fields.
  await request.patch(`/api/users/${editorId}`, { headers: editor, data: { adminNotes: "Changed", active: false } });
  const seen = (await (await request.get(`/api/users/${editorId}`, { headers: admin })).json()) as Record<string, unknown>;
  expect(seen.adminNotes).toBe("Prefers mornings.");
  expect(seen.active).toBe(true);
});

test("phone and time zone are checked", async ({ request }) => {
  const badPhone = await request.patch(`/api/users/${adminId}`, { headers: admin, data: { phone: "call me" } });
  expect(badPhone.status()).toBe(400);
  const badZone = await request.patch(`/api/users/${adminId}`, { headers: admin, data: { timeZone: "Mars/Base" } });
  expect(badZone.status()).toBe(400);
  const good = await request.patch(`/api/users/${adminId}`, { headers: admin, data: { phone: "+1 305 555 0100", timeZone: "Europe/London" } });
  expect(good.ok()).toBe(true);
});

test("a profile photo replaces the initials and is served only when signed in", async ({ page, request, playwright, baseURL }) => {
  const upload = await request.post("/api/profile-photos", {
    headers: admin,
    multipart: { _payload: JSON.stringify({}), file: { name: "e2e-profile.jpg", mimeType: "image/jpeg", buffer: JPEG } },
  });
  expect(upload.ok()).toBe(true);
  const photo = ((await upload.json()) as { doc: { id: number; url: string; width: number; height: number } }).doc;
  // Cropped square and resized for avatars.
  expect([photo.width, photo.height]).toEqual([400, 400]);
  expect((await request.patch(`/api/users/${adminId}`, { headers: admin, data: { photo: photo.id } })).ok()).toBe(true);

  // A fresh context, without the cookie from the logins above.
  const anonymous = await playwright.request.newContext({ baseURL });
  expect((await anonymous.get(photo.url)).status()).toBe(403);
  await anonymous.dispose();

  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");
  const avatar = page.locator(".account-menu__photo");
  await expect(avatar).toBeVisible();
  await expect(page.locator(".account-menu__initials")).toHaveCount(0);
  await expect.poll(() => avatar.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
});

test("the user page lists names, contact details, then role and access, above Email", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");
  await page.goto(`/admin/collections/users/${editorId}`);
  const top = async (label: string) => (await page.getByLabel(label, { exact: true }).first().boundingBox())!.y;
  await expect(page.getByLabel("Title", { exact: true })).toBeVisible();
  const email = (await page.getByRole("textbox", { name: /^Email/ }).boundingBox())!.y;
  expect(await top("First name")).toBe(await top("Last name"));
  expect(await top("First name")).toBeLessThan(await top("Title"));
  expect(await top("Title")).toBeLessThan(await top("Time zone"));
  expect(await top("Time zone")).toBeLessThan(await top("Active"));
  expect(await top("Active")).toBeLessThan(await top("Admin notes"));
  expect(await top("Admin notes")).toBeLessThan(email);
  // One column of fields, no sidebar; only the chosen role is explained.
  await expect(page.locator(".document-fields__sidebar-wrap")).toHaveCount(0);
  await expect(page.getByText("Manages website content.")).toBeVisible();
  await expect(page.getByText("Manages everything")).toHaveCount(0);
  // Trainer record shows only for the Trainer role.
  await expect(page.getByLabel("Active")).toBeChecked();
  await expect(page.getByLabel("Admin notes")).toBeVisible();
  await expect(page.getByText("Trainer record")).toHaveCount(0);
});

test("Time zone is a searchable list: typing a city finds its zone", async ({ page, request }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/admin");
  await page.goto(`/admin/collections/users/${editorId}`);

  await page.getByLabel("Time zone", { exact: true }).fill("Miami");
  await page.getByRole("option", { name: /America\/New_York/ }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Updated successfully")).toBeVisible();
  const saved = (await (await request.get(`/api/users/${editorId}`, { headers: admin })).json()) as { timeZone: string };
  expect(saved.timeZone).toBe("America/New_York");
});
