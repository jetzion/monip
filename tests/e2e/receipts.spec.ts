import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import { expect, test, type APIRequestContext } from "@playwright/test";
import { Document, Page, renderToBuffer, Text } from "@react-pdf/renderer";
import { createElement } from "react";
import sharp from "sharp";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "receipts";
const PASSWORD = randomBytes(12).toString("hex");
const RUN = randomBytes(3).toString("hex");
const ROLES = ["admin", "editor", "trainer", "employee", "supervisor"] as const;
type Role = (typeof ROLES)[number];
type Receipt = { id: number; url: string; width: number; height: number; owner: number | { id: number } };

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

const headers = {} as Record<Role, Record<string, string>>;
const receipts = {} as Record<Exclude<Role, "editor">, Receipt>;
let photo: Buffer;

const upload = (request: APIRequestContext, role: Role | null, file = { name: `e2e-${RUN}-${role}.jpg`, mimeType: "image/jpeg", buffer: photo }) =>
  request.post("/api/receipts", { headers: role ? headers[role] : {}, multipart: { file, _payload: "{}" } });

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request }) => {
  users("create", PASSWORD);
  for (const role of ROLES) {
    const response = await request.post("/api/users/login", { data: { email: `e2e-${USER_SET}-${role}@example.com`, password: PASSWORD } });
    headers[role] = { Authorization: `JWT ${((await response.json()) as { token: string }).token}` };
  }
  // A large sideways phone photo, with its camera data.
  photo = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: "#fff" } })
    .withExif({ IFD0: { Make: "E2ECamera" } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
});

test.afterAll(async ({ request }) => {
  await request.delete(`/api/receipts?where[filename][like]=e2e-${RUN}`, { headers: headers.admin });
  users("delete");
});

test("everyone but editors and visitors uploads receipts, which are theirs", async ({ request }) => {
  for (const role of ["admin", "trainer", "employee", "supervisor"] as const) {
    const response = await upload(request, role);
    expect(response.status(), role).toBe(201);
    receipts[role] = ((await response.json()) as { doc: Receipt }).doc;
    expect(receipts[role].owner, role).toBeTruthy();
  }
  expect((await upload(request, "editor")).status()).toBe(403);
  expect((await upload(request, null)).status()).toBe(403);
});

test("photos are turned upright, made smaller, and lose their camera data", async ({ request }) => {
  expect(receipts.employee).toMatchObject({ width: 1800, height: 2400 });
  const body = await (await request.get(receipts.employee.url, { headers: headers.employee })).body();
  expect((await sharp(body).metadata()).exif).toBeUndefined();
});

test("only images and PDFs are accepted", async ({ request }) => {
  const html = { name: `e2e-${RUN}.html`, mimeType: "text/html", buffer: Buffer.from("<script>alert(1)</script>") };
  expect((await upload(request, "employee", html)).status()).toBe(400);
  const buffer = await renderToBuffer(createElement(Document, null, createElement(Page, null, createElement(Text, null, "Hotel receipt"))));
  const pdf = { name: `e2e-${RUN}.pdf`, mimeType: "application/pdf", buffer };
  expect((await upload(request, "employee", pdf)).status()).toBe(201);
});

test("a receipt opens only for its owner, admins, and the supervisor of its owner", async ({ request }) => {
  const readers: Record<keyof typeof receipts, Role[]> = {
    admin: ["admin"],
    supervisor: ["admin", "supervisor"],
    trainer: ["admin", "supervisor", "trainer"],
    employee: ["admin", "supervisor", "employee"],
  };
  for (const [owner, allowed] of Object.entries(readers) as [keyof typeof receipts, Role[]][]) {
    for (const role of ROLES) {
      const expected = allowed.includes(role);
      const file = await request.get(receipts[owner].url, { headers: headers[role] });
      expect(file.ok(), `${role} opens ${owner}'s file`).toBe(expected);
      if (expected) expect(file.headers()["cache-control"]).toBe("private, no-store");
      const record = await request.get(`/api/receipts/${receipts[owner].id}`, { headers: headers[role] });
      expect(record.ok(), `${role} reads ${owner}'s record`).toBe(expected);
    }
    expect((await request.get(receipts[owner].url)).ok(), `visitor opens ${owner}'s file`).toBe(false);
  }
});

test("receipts cannot be changed, and only their owner or an admin deletes them", async ({ request }) => {
  const path = `/api/receipts/${receipts.trainer.id}`;
  expect((await request.patch(path, { headers: headers.trainer, data: { owner: null } })).status()).toBe(403);
  for (const role of ["employee", "supervisor", "editor"] as const) {
    expect((await request.delete(path, { headers: headers[role] })).ok(), role).toBe(false);
  }
  expect((await request.delete(path, { headers: headers.trainer })).status()).toBe(200);
  expect((await request.get(receipts.trainer.url, { headers: headers.admin })).ok()).toBe(false);
});
