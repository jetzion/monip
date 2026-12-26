import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import sharp from "sharp";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "concepts";
const PASSWORD = randomBytes(12).toString("hex");
const CONCEPTS = "/api/product-concepts";
const QUOTES = "/api/concept-quotes";
const FILES = "/api/concept-files";
const ROLES = ["admin", "editor", "trainer", "employee", "supervisor"] as const;
type Role = (typeof ROLES)[number];
type Concept = {
  id: number;
  name: string;
  status: string;
  revision: number;
  submitterName: string;
  factoryName?: string | null;
  sentOn?: string | null;
  factoryQuestions?: string | null;
  outcome?: string | null;
  quotes?: unknown;
  history: { action: string; byName: string; comment: string | null }[];
};

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });
const email = (role: Role) => `e2e-${USER_SET}-${role}@example.com`;
const headers = {} as Record<Role, Record<string, string>>;

/** An answer as the rich text editor saves it. */
const answer = (text: string) => ({
  root: {
    type: "root", version: 1, format: "", indent: 0, direction: null,
    children: [{ type: "paragraph", version: 1, format: "", indent: 0, direction: null, textFormat: 0, children: [{ type: "text", version: 1, text, format: 0, detail: 0, mode: "normal", style: "" }] }],
  },
});
const act = (request: APIRequestContext, role: Role, id: number, action: string, data: object = {}) =>
  request.post(`${CONCEPTS}/${id}/${action}`, { headers: headers[role], data });
const create = async (request: APIRequestContext, role: Role, data: object = {}) => {
  const response = await request.post(CONCEPTS, { headers: headers[role], data: { name: "E2E bottle", description: "A steel bottle.", ...data } });
  expect(response.ok(), await response.text()).toBe(true);
  return ((await response.json()) as { doc: Concept }).doc;
};
const read = async (request: APIRequestContext, role: Role, id: number) =>
  (await (await request.get(`${CONCEPTS}/${id}`, { headers: headers[role] })).json()) as Concept;
const upload = (request: APIRequestContext, role: Role, name: string, buffer: Buffer, mimeType = "application/octet-stream") =>
  request.post(FILES, { headers: headers[role], multipart: { file: { name, mimeType, buffer }, _payload: "{}" } });
/** A concept the AI has reviewed and drafted a specification for. */
const drafted = async (request: APIRequestContext, role: Role, data: object = {}) => {
  const { id } = await create(request, role, data);
  for (const [action, body] of [["start-review"], ["discuss"], ["discuss", { answer: answer("20 cm tall") }], ["draft"]] as [string, object?][]) {
    const response = await act(request, role, id, action, body);
    expect(response.ok(), `${action}: ${await response.text()}`).toBe(true);
  }
  return id;
};
const approved = async (request: APIRequestContext, role: Role, data: object = {}) => {
  const id = await drafted(request, role, data);
  expect((await act(request, role, id, "request-approval")).ok()).toBe(true);
  expect((await act(request, "admin", id, "approve")).ok()).toBe(true);
  return id;
};
const png = () => sharp({ create: { width: 40, height: 30, channels: 3, background: "#336699" } }).png().toBuffer();

test.beforeAll(async ({ request }) => {
  users("create", PASSWORD);
  for (const role of ROLES) {
    const { token } = (await (await request.post("/api/users/login", { data: { email: email(role), password: PASSWORD } })).json()) as { token: string };
    headers[role] = { Authorization: `JWT ${token}` };
  }
});

test.afterAll(() => {
  users("delete");
});

test("everyone but editors and visitors sees all concepts; only the submitter, supervisors, and admins change them", async ({ request, playwright, baseURL }) => {
  const { id } = await create(request, "employee");
  for (const role of ["admin", "supervisor", "trainer", "employee"] as Role[]) expect((await read(request, role, id)).name, role).toBe("E2E bottle");

  const visitor = await playwright.request.newContext({ baseURL });
  for (const path of [CONCEPTS, `${CONCEPTS}/${id}`, FILES, QUOTES]) {
    expect((await visitor.get(path)).status(), path).toBe(403);
    expect((await request.get(path, { headers: headers.editor })).status(), path).toBe(403);
  }
  expect((await visitor.post(`${CONCEPTS}/${id}/start-review`)).status()).toBe(403);
  await visitor.dispose();
  expect((await request.post(CONCEPTS, { headers: headers.editor, data: { name: "No" } })).status()).toBe(403);

  expect((await request.patch(`${CONCEPTS}/${id}`, { headers: headers.trainer, data: { name: "Taken" } })).ok()).toBe(false);
  expect((await act(request, "trainer", id, "start-review")).status()).toBe(403);
  for (const role of ["employee", "supervisor", "admin"] as Role[]) {
    expect((await request.patch(`${CONCEPTS}/${id}`, { headers: headers[role], data: { name: `By ${role}` } })).ok(), role).toBe(true);
  }
  for (const role of ["trainer", "employee", "supervisor"] as Role[]) {
    expect((await request.delete(`${CONCEPTS}/${id}`, { headers: headers[role] })).status(), role).toBe(403);
  }
});

test("nobody sets the status, revision, submitter, or history themselves", async ({ request }) => {
  const forged = { status: "readyForFactory", revision: 9, submitterName: "Someone", history: [{ action: "approve", at: "2026-01-01", byName: "Someone" }] };
  const made = await create(request, "employee", forged);
  expect(made).toMatchObject({ status: "draft", revision: 1, submitterName: "E2E employee", history: [] });
  await request.patch(`${CONCEPTS}/${made.id}`, { headers: headers.admin, data: forged });
  expect(await read(request, "admin", made.id)).toMatchObject({ status: "draft", revision: 1, submitterName: "E2E employee", history: [] });
});

test("only an admin approves, what is approved is locked, and a change starts a new revision", async ({ request }) => {
  const id = await drafted(request, "employee");
  expect((await act(request, "admin", id, "approve")).status()).toBe(400);
  await act(request, "employee", id, "request-approval");
  expect((await request.patch(`${CONCEPTS}/${id}`, { headers: headers.admin, data: { name: "Changed" } })).ok()).toBe(false);
  for (const role of ["employee", "supervisor"] as Role[]) expect((await act(request, role, id, "approve")).status(), role).toBe(403);
  expect((await act(request, "admin", id, "return")).status()).toBe(400);
  expect((await act(request, "admin", id, "approve")).ok()).toBe(true);
  expect((await request.patch(`${CONCEPTS}/${id}`, { headers: headers.employee, data: { name: "Changed" } })).ok()).toBe(false);

  // With the factory: its questions can be recorded, the product cannot change.
  expect((await act(request, "employee", id, "send", { sentOn: "2027-01-05" })).status()).toBe(400);
  expect((await act(request, "employee", id, "send", { sentOn: "2027-01-05", factoryName: "Ningbo Test" })).ok()).toBe(true);
  await request.patch(`${CONCEPTS}/${id}`, { headers: headers.employee, data: { name: "Changed", factoryQuestions: "Which lid?" } });
  expect(await read(request, "employee", id)).toMatchObject({ name: "E2E bottle", factoryName: "Ningbo Test", factoryQuestions: "Which lid?", status: "withFactory", sentOn: "2027-01-05T12:00:00.000Z" });

  expect((await act(request, "employee", id, "revise")).status()).toBe(400);
  expect((await act(request, "employee", id, "revise", { comment: "Wider lid" })).ok()).toBe(true);
  const revised = await read(request, "employee", id);
  expect(revised).toMatchObject({ status: "inDiscovery", revision: 2 });
  expect(revised.history.map(({ action }) => action)).toEqual(["start-review", "request-approval", "approve", "send", "revise"]);
  expect(revised.history.at(-1)).toMatchObject({ byName: "E2E employee", comment: "Revision 2: Wider lid" });
});

test("a hold and a closing keep the status to go back to", async ({ request }) => {
  const id = await approved(request, "trainer");
  await act(request, "trainer", id, "hold");
  expect((await read(request, "trainer", id)).status).toBe("onHold");
  expect((await act(request, "trainer", id, "close")).status()).toBe(400);
  expect((await act(request, "trainer", id, "close", { outcome: "notGoingAhead" })).ok()).toBe(true);
  expect((await act(request, "supervisor", id, "reopen")).status()).toBe(403);
  expect((await act(request, "admin", id, "reopen")).ok()).toBe(true);
  expect(await read(request, "trainer", id)).toMatchObject({ status: "readyForFactory", outcome: null });
});

test("a status change and an edit made together never change a locked concept", async ({ request }) => {
  for (let round = 0; round < 6; round++) {
    // In turns: each person's calls to the AI are limited.
    const role = (["employee", "trainer", "supervisor"] as const)[round % 3];
    const id = await drafted(request, role);
    const [edit, ask] = await Promise.all([
      request.patch(`${CONCEPTS}/${id}`, { headers: headers[role], data: { customerName: "Edited" } }),
      act(request, role, id, "request-approval"),
    ]);
    expect(ask.ok()).toBe(true);
    expect(await read(request, role, id)).toMatchObject({ status: "readyForApproval", customerName: edit.ok() ? "Edited" : null });
  }
});

test("only admins add, see, or download a quote", async ({ request, playwright, baseURL }) => {
  const id = await approved(request, "employee");
  const quote = { concept: id, factoryName: "Secret Factory", amount: 3.25, currency: "USD", quantity: 1000, quotedOn: "2027-01-10" };
  for (const role of ["employee", "trainer", "supervisor", "editor"] as Role[]) {
    expect((await request.post(QUOTES, { headers: headers[role], data: quote })).status(), role).toBe(403);
  }
  // The file is optional.
  expect((await request.post(QUOTES, { headers: headers.admin, data: quote })).ok()).toBe(true);
  const saved = await request.post(QUOTES, {
    headers: headers.admin,
    multipart: { file: { name: "quote.png", mimeType: "image/png", buffer: await png() }, _payload: JSON.stringify(quote) },
  });
  expect(saved.ok(), await saved.text()).toBe(true);
  const { doc } = (await saved.json()) as { doc: { id: number; url: string } };
  expect((await request.get(doc.url, { headers: headers.admin })).status()).toBe(200);

  const visitor = await playwright.request.newContext({ baseURL });
  expect((await visitor.get(doc.url)).status()).toBe(403);
  await visitor.dispose();
  for (const role of ["employee", "trainer", "supervisor", "editor"] as Role[]) {
    expect((await request.get(doc.url, { headers: headers[role] })).status(), role).toBe(403);
    expect((await request.get(`${QUOTES}/${doc.id}`, { headers: headers[role] })).status(), role).toBe(403);
    expect(await (await request.get(`${CONCEPTS}/${id}?depth=2`, { headers: headers[role] })).text(), role).not.toMatch(/Secret Factory|3\.25|quote/);
  }
  expect(JSON.stringify((await read(request, "admin", id)).quotes)).toContain("Secret Factory");

  // Deleting the concept deletes its quotes.
  expect((await request.delete(`${CONCEPTS}/${id}`, { headers: headers.admin })).ok()).toBe(true);
  expect((await request.get(`${QUOTES}/${doc.id}`, { headers: headers.admin })).status()).toBe(404);
});

test("accepts the listed file types only, keeps them private, and deletes them with the concept", async ({ request, playwright, baseURL }) => {
  const image = await upload(request, "employee", "bottle.png", await png(), "image/png");
  expect(image.ok(), await image.text()).toBe(true);
  const { doc } = (await image.json()) as { doc: { id: number; url: string } };
  const accepted: Record<string, string> = {
    "logo.svg": '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
    "logo.eps": "%!PS-Adobe-3.0 EPSF-3.0\n",
    "part.step": "ISO-10303-21;\nHEADER;\n",
    "part.dxf": "  0\nSECTION\n",
    "part.dwg": "AC1032\0\0\0\0\0\0",
  };
  const kept = [doc.id];
  for (const [name, content] of Object.entries(accepted)) {
    const response = await upload(request, "employee", name, Buffer.from(content.padEnd(200)));
    expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
    const file = ((await response.json()) as { doc: { id: number; url: string } }).doc;
    kept.push(file.id);
    const served = await request.get(file.url, { headers: headers.trainer });
    expect(served.headers()["content-disposition"], name).toBe("attachment");
  }
  const large = await upload(request, "employee", "large.dxf", Buffer.alloc(24 * 1024 * 1024, 32));
  expect(large.ok(), await large.text()).toBe(true);
  kept.push(((await large.json()) as { doc: { id: number } }).doc.id);
  const refused: [string, string | Buffer][] = [
    ["page.html", "<html></html>"],
    ["part.step", Buffer.concat([Buffer.from("MZ"), Buffer.alloc(300)])],
    ["logo.svg", '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
    ["big.dxf", Buffer.alloc(25 * 1024 * 1024 + 1, 32)],
  ];
  for (const [name, content] of refused) expect((await upload(request, "employee", name, Buffer.from(content))).status(), name).toBe(400);

  const shown = await request.get(doc.url, { headers: headers.trainer });
  expect(shown.status()).toBe(200);
  expect(shown.headers()["cache-control"]).toBe("private, no-store");
  const visitor = await playwright.request.newContext({ baseURL });
  expect((await visitor.get(doc.url)).status()).toBe(403);
  await visitor.dispose();
  expect((await request.get(doc.url, { headers: headers.editor })).status()).toBe(403);
  expect((await upload(request, "editor", "no.png", await png(), "image/png")).status()).toBe(403);
  expect((await request.delete(`${FILES}/${doc.id}`, { headers: headers.employee })).ok()).toBe(false);

  const { id } = await create(request, "employee", { files: kept.map((file) => ({ file })) });
  expect((await request.delete(`${CONCEPTS}/${id}`, { headers: headers.admin })).ok()).toBe(true);
  for (const file of kept) expect((await request.get(`${FILES}/${file}`, { headers: headers.admin })).status()).toBe(404);
});

type Discovery = Concept & {
  conversation: { from: string; text: string; byName?: string | null; ready?: boolean }[];
  decisions: { id: string; kind: string; text: string; byStaff: boolean }[];
  openItems: { id: string; text: string; blocking: boolean; byStaff: boolean }[];
};
const discuss = (request: APIRequestContext, role: Role, id: number, message?: string) =>
  request.post(`${CONCEPTS}/${id}/discuss`, { headers: headers[role], data: message ? { answer: answer(message) } : {} });
const discovery = async (request: APIRequestContext, id: number) => (await read(request, "admin", id)) as Discovery;

test("the AI reviews, asks, and keeps the record; blocking items stop approval; staff's corrections stay", async ({ request }) => {
  const { doc: file } = (await (await upload(request, "employee", "acme-secret.png", await png(), "image/png")).json()) as { doc: { id: number; filename: string } };
  const { doc: cad } = (await (await upload(request, "employee", "bag.dxf", Buffer.from("  0\nSECTION\n".padEnd(200)))).json()) as { doc: { id: number } };
  const { id } = await create(request, "employee", {
    description: "A bag for Acme Cruises.",
    customerName: "Acme Cruises",
    targetCost: 77.25,
    files: [{ file: file.id, note: "Front, for ACME cruises" }, { file: cad.id }],
  });
  expect((await discuss(request, "employee", id)).status()).toBe(400);
  await act(request, "employee", id, "start-review");
  for (const role of ["trainer", "editor"] as Role[]) expect((await discuss(request, role, id)).status(), role).toBe(403);
  const first = await discuss(request, "employee", id);
  expect(first.ok(), await first.text()).toBe(true);

  let concept = await discovery(request, id);
  const sent = concept.conversation[0].text;
  expect(sent).toContain("What size is it?");
  expect(sent).toContain("[image_url]");
  expect(sent).toContain("DXF file that you cannot see");
  // Never names, costs, or file names.
  expect(sent).toContain("A bag for [customer].");
  expect(sent).not.toMatch(/acme|77\.25|E2E employee/i);
  expect(concept.openItems).toMatchObject([{ text: "Size of the bag", blocking: true, byStaff: false }]);
  expect((await act(request, "employee", id, "request-approval")).status()).toBe(400);
  expect((await discuss(request, "employee", id)).status()).toBe(400);

  // A correction by staff outlives the AI's next answer, and nobody can forge the conversation.
  const decisions = [{ ...concept.decisions[0], text: "It is a paper bag." }];
  await request.patch(`${CONCEPTS}/${id}`, { headers: headers.employee, data: { decisions, conversation: [] } });
  expect((await discuss(request, "employee", id, "30 x 40 cm")).ok()).toBe(true);
  concept = await discovery(request, id);
  expect(concept.conversation.map(({ from }) => from)).toEqual(["ai", "staff", "ai"]);
  expect(concept.conversation[1]).toMatchObject({ text: "30 x 40 cm", byName: "E2E employee" });
  expect(concept.decisions.map(({ text, byStaff }) => [text, byStaff])).toEqual([["It is a paper bag.", true], ["It is a bag.", false], ["30 x 40 cm", false]]);
  expect(concept.openItems).toMatchObject([{ text: "Exact color code", blocking: false }]);

  // The AI is unavailable: the message is kept, and can be tried again.
  const failed = await discuss(request, "employee", id, "fail");
  expect(failed.status()).toBe(503);
  expect(await failed.text()).toContain("Your message is saved");
  expect((await discovery(request, id)).conversation.at(-1)).toMatchObject({ from: "staff", text: "fail" });

  // After a change, the specification has to be drafted before approval.
  expect((await act(request, "employee", id, "draft")).status()).toBe(400);
  await discuss(request, "employee", id, `Blue, as in ${file.filename}`);
  // The AI is told which file is meant, never its name.
  const answered = (await discovery(request, id)).conversation.at(-1)!.text;
  expect(answered).toContain("Blue, as in File 1");
  expect(answered).not.toMatch(/acme/i);
  expect((await act(request, "employee", id, "request-approval")).status()).toBe(400);
  expect((await act(request, "employee", id, "draft")).ok()).toBe(true);
  expect((await act(request, "employee", id, "request-approval")).ok()).toBe(true);
  expect((await discuss(request, "employee", id, "More")).status()).toBe(400);
  await act(request, "admin", id, "return", { comment: "Check the handle." });
  expect((await discovery(request, id)).conversation.at(-1)).toMatchObject({ from: "staff", text: "Check the handle." });
});

type Spec = { sections: { title: string; text: string }[]; changes: string | null; readiness: string | null };
type Specified = Concept & { spec: Spec; specIsCurrent: boolean };
const specified = async (request: APIRequestContext, id: number) => (await read(request, "admin", id)) as Specified;
const pdf = (request: APIRequestContext, role: Role, id: number, query = "") => request.get(`${CONCEPTS}/${id}/specification${query}`, { headers: headers[role] });

test("the specification is drafted, corrected, approved, and kept, without names or costs", async ({ request, playwright, baseURL }) => {
  const { doc: image } = (await (await upload(request, "employee", "front.png", await png(), "image/png")).json()) as { doc: { id: number } };
  const { doc: hidden } = (await (await upload(request, "employee", "brief.png", await png(), "image/png")).json()) as { doc: { id: number } };
  const id = await drafted(request, "employee", {
    name: "Acme Cruises bag",
    customerName: "Acme Cruises",
    targetCost: 77.25,
    files: [{ file: hidden.id, inSpec: false }, { file: image.id, note: "Front for Acme Cruises", standing: "approved" }],
  });
  let concept = await specified(request, id);
  expect(concept.specIsCurrent).toBe(true);
  const sent = concept.spec.sections[1].text;
  expect(sent).toContain("File 1 (left out of the specification)");
  expect(sent).toContain("File 2 (approved look), described as: Front for [customer]");
  expect(sent).not.toMatch(/acme|77\.25|E2E employee/i);

  // Staff correct the text; that alone does not outdate it, a changed description does.
  const sections = [{ title: "Purpose", text: "A strong bag for Acme Cruises." }];
  const patch = (data: object, role: Role = "employee") => request.patch(`${CONCEPTS}/${id}`, { headers: headers[role], data });
  expect((await patch({ spec: { ...concept.spec, sections } }, "trainer")).ok()).toBe(false);
  expect((await patch({ spec: { ...concept.spec, sections } })).ok()).toBe(true);
  expect((await specified(request, id)).specIsCurrent).toBe(true);
  await patch({ description: "A larger bag.", specIsCurrent: true });
  expect((await specified(request, id)).specIsCurrent).toBe(false);
  expect(await (await act(request, "employee", id, "request-approval")).text()).toContain("Draft it again");
  expect((await act(request, "trainer", id, "draft")).status()).toBe(403);
  expect((await act(request, "employee", id, "draft")).ok()).toBe(true);
  // The AI saw the correction.
  expect((await specified(request, id)).spec.sections[1].text).toContain("A strong bag for [customer].");
  await patch({ spec: { ...concept.spec, sections } });

  const draft = await pdf(request, "trainer", id);
  expect(draft.headers()["content-type"]).toBe("application/pdf");
  expect(draft.headers()["content-disposition"]).toBe('attachment; filename="specification-bag-r1-draft.pdf"');
  expect((await draft.body()).subarray(0, 5).toString()).toBe("%PDF-");
  expect((await pdf(request, "admin", id, "?revision=1")).status()).toBe(404);
  await act(request, "employee", id, "request-approval");
  expect((await act(request, "admin", id, "approve")).ok()).toBe(true);

  // The approved copy: cleaned of names, and out of everyone's reach to change.
  const where = `where[concept][equals]=${id}`;
  const revisions = async (role: Role) => request.get(`/api/concept-revisions?${where}&depth=0`, { headers: headers[role] });
  const { docs } = (await (await revisions("employee")).json()) as { docs: (Spec & { id: number; name: string; approvedByName: string; files: { number: number }[] })[] };
  expect(docs).toMatchObject([{ revision: 1, name: "bag", approvedByName: "E2E admin", files: [{ number: 2, standing: "approved", note: "Front for the customer" }] }]);
  expect(docs[0].sections).toMatchObject([{ text: "A strong bag for the customer." }]);
  expect((await request.patch(`/api/concept-revisions/${docs[0].id}`, { headers: headers.admin, data: { name: "No" } })).status()).toBe(403);
  expect((await request.delete(`/api/concept-revisions/${docs[0].id}`, { headers: headers.admin })).status()).toBe(403);
  const visitor = await playwright.request.newContext({ baseURL });
  for (const path of [`${CONCEPTS}/${id}/specification?revision=1`, "/api/concept-revisions"]) {
    expect((await visitor.get(path)).status(), path).toBe(403);
    expect((await request.get(path, { headers: headers.editor })).status(), path).toBe(403);
  }
  await visitor.dispose();

  // A new revision leaves the first as it was; the AI is given it to say what changed.
  await act(request, "employee", id, "revise", { comment: "Wider" });
  await patch({ files: [] });
  await discuss(request, "employee", id);
  expect((await act(request, "employee", id, "draft")).ok()).toBe(true);
  concept = await specified(request, id);
  expect(concept.spec.sections[1].text).toContain("Earlier approved specification, revision 1:");
  await act(request, "employee", id, "request-approval");
  expect((await act(request, "admin", id, "approve")).ok()).toBe(true);
  const kept = ((await (await revisions("admin")).json()) as { docs: { revision: number; changes: string | null; sections: unknown[]; files: unknown[] }[] }).docs;
  expect(kept.map(({ revision, changes, sections: text, files }) => [revision, changes, text.length, files.length]).sort()).toEqual([[1, null, 1, 1], [2, "A wider lid.", 2, 0]]);
  for (const query of ["?revision=1", "?revision=2&cost=1"]) expect((await pdf(request, "employee", id, query)).ok(), query).toBe(true);

  // All of it goes with the concept, files of earlier revisions too.
  expect((await request.delete(`${CONCEPTS}/${id}`, { headers: headers.admin })).ok()).toBe(true);
  expect(((await (await revisions("admin")).json()) as { docs: unknown[] }).docs).toEqual([]);
  expect((await request.get(`${FILES}/${image.id}`, { headers: headers.admin })).status()).toBe(404);
  await request.delete(`${FILES}/${hidden.id}`, { headers: headers.admin });
});

test("an AI picture is made on request, always labeled, and approved as the look only by an admin", async ({ request }) => {
  const { id } = await create(request, "supervisor");
  const picture = (role: Role, description?: string) => act(request, role, id, "picture", { description });
  expect((await picture("supervisor", "The bag")).status()).toBe(400);
  await act(request, "supervisor", id, "start-review");
  for (const role of ["employee", "trainer", "editor"] as Role[]) expect((await picture(role, "The bag")).status(), role).toBe(403);
  expect((await picture("supervisor", " ")).status()).toBe(400);
  expect((await picture("supervisor", "fail")).status()).toBe(503);
  const made = await picture("supervisor", "The bag, open");
  expect(made.ok(), await made.text()).toBe(true);

  type Row = { file: { id: number; aiGenerated: boolean; mimeType: string }; note: string; standing: string; aiGenerated: boolean };
  const files = async () => ((await read(request, "admin", id)) as unknown as { files: Row[] }).files;
  const [row] = await files();
  expect(row).toMatchObject({ note: "The bag, open", standing: "illustrative", aiGenerated: true, file: { aiGenerated: true, mimeType: "image/jpeg" } });

  // The label cannot be taken off, nor put on an uploaded file.
  const patch = (role: Role, rows: object[]) => request.patch(`${CONCEPTS}/${id}`, { headers: headers[role], data: { files: rows } });
  const { doc: own } = (await (await upload(request, "supervisor", "own.png", await png(), "image/png")).json()) as { doc: { id: number } };
  expect((await patch("supervisor", [{ file: row.file.id, aiGenerated: false }, { file: own.id, standing: "approved", aiGenerated: true }])).ok()).toBe(true);
  expect((await files()).map(({ aiGenerated }) => aiGenerated)).toEqual([true, false]);
  expect((await patch("supervisor", [{ file: row.file.id, standing: "approved" }, { file: own.id }])).status()).toBe(403);
  expect((await patch("admin", [{ file: row.file.id, standing: "approved" }, { file: own.id }])).ok()).toBe(true);
  expect((await patch("supervisor", [{ file: row.file.id, standing: "approved", note: "Open" }, { file: own.id }])).ok()).toBe(true);
});

const login = async (page: Page, role: Role) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email(role));
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL(/\/admin$/);
};

const openTab = (page: Page, name: string) => page.locator(".tabs-field__tab-button", { hasText: name }).click();

test("a concept goes from idea to factory in the admin", async ({ page, request, browser }) => {
  test.setTimeout(60_000);
  await login(page, "employee");
  await page.goto("/admin/collections/product-concepts/create");
  await page.getByLabel("Name").fill("E2E screen lamp");
  await page.getByLabel("Description").fill("A small desk lamp.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForURL(/product-concepts\/\d+/);
  const id = Number(page.url().match(/product-concepts\/(\d+)/)![1]);
  const panel = page.locator(".concept-status");
  await expect(page.getByText("Quotes (admins only)")).toHaveCount(0);
  await panel.getByRole("button", { name: "Start review" }).click();
  // The AI starts by itself.
  const chat = page.locator(".concept-chat");
  await expect(chat).toContainText("What size is it?");
  await expect(panel.locator(".status-pill")).toHaveText("In discovery");
  // Only the step that works now is offered.
  await expect(panel).toContainText("1 blocking item is still open. Resolve them first.");
  await expect(panel.getByRole("button", { name: "Ask for approval" })).toHaveCount(0);
  const editor = chat.getByRole("textbox", { name: "Your answer" });
  await expect(chat.getByRole("button", { name: "Send" })).toBeDisabled();
  await editor.click();
  await chat.getByRole("button", { name: "Numbered list" }).click();
  await page.keyboard.type("20 cm tall");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Blue");
  await expect(editor.locator("ol li")).toHaveCount(2);
  // Its numbers show, and nothing beside them looks like part of the list.
  await expect(editor.locator("ol")).toHaveCSS("list-style-type", "decimal");
  await editor.locator("li").first().hover();
  await expect(chat.locator(".add-block-menu, .draggable-block-menu")).toHaveCount(0);
  await chat.getByRole("button", { name: "Bulleted list" }).click();
  await expect(editor.locator("ul")).toHaveCSS("list-style-type", "disc");
  await chat.getByRole("button", { name: "Numbered list" }).click();
  // An unsent answer is kept while another tab is open.
  await panel.getByRole("button", { name: "1 open item, 1 blocking" }).click();
  await expect(page.locator(".concept-row", { hasText: "Size of the bag" })).toContainText("Blocking: Salesperson");
  await expect(chat).toBeHidden();
  await panel.getByRole("button", { name: "Answer the AI" }).click();
  await expect(editor.locator("ol li")).toHaveCount(2);
  await chat.getByRole("button", { name: "Send" }).click();
  await expect(chat).toContainText("The AI thinks this is ready.");
  // The newest question is on top; the older one is collapsed, and opens with its answer.
  expect(((await (await request.get(`${CONCEPTS}/${id}`, { headers: headers.admin })).json()) as Discovery).conversation[1].text).toBe("1. 20 cm tall\n2. Blue");
  await chat.getByText("Show the earlier question").click();
  const older = chat.locator(".concept-chat__older details");
  await expect(older).toHaveCount(1);
  await expect(older.locator("summary")).toContainText("1. What size is it?");
  await expect(older.locator(".concept-chat__entry--ai")).toBeHidden();
  await older.locator("summary").click();
  await expect(older.locator(".concept-chat__entry--ai")).toBeVisible();
  await expect(older.locator(".concept-chat__entry--staff li")).toHaveText(["20 cm tall", "Blue"]);
  const chatAxe = await new AxeBuilder({ page }).include(".concept-chat").analyze();
  expect(chatAxe.violations).toEqual([]);
  const spec = page.locator(".concept-spec");
  await panel.getByRole("button", { name: "Draft the specification" }).click();
  await expect(spec).toContainText("Check the draft below");
  await expect(page.locator(".concept-row", { hasText: "1. Purpose" })).toBeVisible();
  const specAxe = await new AxeBuilder({ page }).include(".concept-spec").analyze();
  expect(specAxe.violations).toEqual([]);
  await panel.getByRole("button", { name: "Ask for approval" }).click();
  await panel.getByLabel("Comment (optional)").fill("Please check the size.");
  await panel.getByRole("button", { name: "Ask for approval" }).click();
  await expect(panel.locator(".status-pill")).toHaveText("Ready for approval");
  await panel.getByRole("button", { name: "History" }).click();
  await expect(panel).toContainText("Please check the size.");
  await expect(panel.getByRole("button", { name: "Approve" })).toHaveCount(0);
  await openTab(page, "Details");
  await expect(page.getByLabel("Name")).toBeDisabled();
  await expect(page.locator(".tabs-field__tab-button", { hasText: "Factory" })).toBeHidden();

  const adminPage = await (await browser.newContext()).newPage();
  await login(adminPage, "admin");
  await adminPage.goto(`/admin/collections/product-concepts/${id}`);
  const review = adminPage.locator(".concept-status");
  await openTab(adminPage, "Factory");
  await expect(adminPage.getByText("Quotes (admins only)")).toBeVisible();
  await review.getByText("More", { exact: true }).click();
  await expect(adminPage.getByRole("button", { name: "Put on hold" })).toBeVisible();
  await adminPage.keyboard.press("Escape");
  await review.getByRole("button", { name: "Approve" }).click();
  await review.getByRole("button", { name: "Approve" }).click();
  await expect(review.locator(".status-pill")).toHaveText("Ready for factory review");
  const axe = await new AxeBuilder({ page: adminPage }).include(".concept-status").analyze();
  expect(axe.violations).toEqual([]);
  await adminPage.context().close();

  await page.reload();
  await openTab(page, "Specification");
  const file = page.waitForEvent("download");
  await spec.getByRole("link", { name: "Download revision 1 (PDF)" }).click();
  expect((await file).suggestedFilename()).toBe("specification-e2e-screen-lamp-r1.pdf");
  await expect(spec).toContainText("Approved by E2E admin");
  await expect(spec.getByRole("link", { name: /draft/ })).toHaveCount(0);
  await panel.getByRole("button", { name: "Record as sent to factory" }).click();
  await panel.getByLabel("Factory").fill("Ningbo Test");
  await panel.getByRole("button", { name: "Record as sent to factory" }).click();
  await expect(panel.locator(".status-pill")).toHaveText("With factory");
  await page.getByLabel("The factory's questions").fill("Which plug?");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(async () => (await read(request, "employee", id)).factoryQuestions).toBe("Which plug?");

  await page.goto("/admin/collections/product-concepts");
  const row = page.getByRole("row", { name: /E2E screen lamp/ });
  await expect(row).toContainText("With factory");
  await expect(row).toContainText("E2E employee");
});

test("a concept the AI has not seen offers a review, and only to who can work on it", async ({ page, request, browser }) => {
  const { id } = await create(request, "employee");
  await act(request, "employee", id, "start-review");
  await login(page, "employee");
  await page.goto(`/admin/collections/product-concepts/${id}`);
  const chat = page.locator(".concept-chat");
  await expect(chat).toContainText("The AI has not looked at this concept yet.");
  await chat.getByRole("button", { name: "Ask the AI to review this concept" }).click();
  await expect(chat).toContainText("What size is it?");
  // The AI's idea can be changed before the picture is made.
  await expect(chat.getByText("The AI suggests a picture")).toBeVisible();
  await expect(chat.getByLabel("What should it show?")).toHaveValue("The bag with its handles up.");
  // The page has just loaded again: what is typed before it is ready is lost.
  await expect(page.locator('form[data-form-ready="true"]')).toBeVisible();
  await chat.getByLabel("What should it show?").fill("The bag from the side");
  await chat.getByRole("button", { name: "Create picture" }).click();
  // The page opens on the files, with the picture on its card.
  const label = page.locator(".concept-row", { hasText: "The bag from the side" });
  await expect(label.locator("img")).toBeVisible();
  await expect(label).toContainText("AI-generated, illustrative");
  const axe = await new AxeBuilder({ page }).include(".concept-status").include(".concept-row").analyze();
  expect(axe.violations).toEqual([]);

  const other = await (await browser.newContext()).newPage();
  await login(other, "trainer");
  await other.goto(`/admin/collections/product-concepts/${id}`);
  await expect(other.locator(".concept-chat")).toContainText("What size is it?");
  await expect(other.locator(".concept-chat").getByLabel("Your answer")).toHaveCount(0);
  await other.context().close();
});

// Patched in patches/@payloadcms__ui@*.patch: the row stayed empty, and its card closed.
test("a file card opens and loads when it is added just before the server answers an earlier edit", async ({ page }) => {
  await login(page, "employee");
  await page.goto("/admin/collections/product-concepts/create");
  await expect(page.locator('form[data-form-ready="true"]')).toBeVisible();
  let clicked = () => {};
  const click = new Promise<void>((resolve) => (clicked = resolve));
  await page.route("**/product-concepts/create", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const response = await route.fetch();
    await click;
    await route.fulfill({ response });
  });
  const edit = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/create"));
  await page.getByLabel("Name").fill("E2E bag");
  await edit;
  await page.getByRole("button", { name: "Add File" }).click();
  clicked();
  await expect(page.locator("#field-files").getByRole("button", { name: "Create New" })).toBeVisible();
});

test("editors have no Product Concepts page", async ({ page }) => {
  await login(page, "editor");
  await expect(page.locator("#nav-product-concepts")).toHaveCount(0);
  await page.goto("/admin/collections/product-concepts");
  await expect(page.locator(".collection-list--product-concepts")).toHaveCount(0);
});
