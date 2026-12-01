import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

// Its own accounts: other specs that need admins may run in parallel workers.
const USER_SET = "categories";
const ADMIN = `e2e-${USER_SET}-admin@example.com`;
const PASSWORD = randomBytes(12).toString("hex");
// Desktop rows hold 8 tags, so 9 make the row scroll whatever the database holds.
const TITLES = Array.from({ length: 9 }, (_, i) => `e2e Category ${i + 1}`);

const users = (...args: string[]) =>
  execFileSync("pnpm", ["-s", "payload", "run", "scripts/e2e-users.ts", ...args], {
    stdio: "pipe",
    env: { ...process.env, E2E_USER_SET: USER_SET },
  });

let headers: Record<string, string>;
const created: { id: number; slug: string }[] = [];

test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 1280, height: 900 } });

test.beforeAll(async ({ request }) => {
  users("create", PASSWORD);
  const login = await request.post("/api/users/login", { data: { email: ADMIN, password: PASSWORD } });
  headers = { Authorization: `JWT ${((await login.json()) as { token: string }).token}` };
  // Sorted last, so the last ones start out of view.
  for (const title of TITLES) {
    const response = await request.post("/api/categories", { headers, data: { title, sortOrder: 9999 } });
    expect(response.ok()).toBe(true);
    created.push(((await response.json()) as { doc: { id: number; slug: string } }).doc);
  }
});

test.afterAll(async ({ request }) => {
  for (const { id } of created) await request.delete(`/api/categories/${id}`, { headers });
  users("delete");
});

const list = (page: Page) => page.getByRole("list", { name: "Categories" });

test("category tags fill the band below the inquiry button, 8 across, and scroll with the arrows", async ({ page }) => {
  await page.goto("/products");
  const tags = list(page).getByRole("listitem");
  expect(await tags.count()).toBeGreaterThan(8);

  const listBox = (await list(page).boundingBox())!;
  const button = (await page.getByRole("main").getByRole("link", { name: "Product inquiry" }).first().boundingBox())!;
  expect(listBox.y).toBeGreaterThan(button.y + button.height);
  // The band's content is 1104 px wide at this viewport; the arrows take the rest.
  expect(listBox.width).toBeGreaterThan(1000);
  const visible = async () => {
    let count = 0;
    for (const box of await Promise.all((await tags.all()).map((tag) => tag.boundingBox()))) {
      if (box && box.x >= listBox.x - 1 && box.x + box.width <= listBox.x + listBox.width + 1) count++;
    }
    return count;
  };
  expect(await visible()).toBe(8);

  const previous = page.getByRole("button", { name: "Previous categories" });
  const next = page.getByRole("button", { name: "Next categories" });
  await expect(previous).toBeDisabled();
  const last = list(page).getByRole("link", { name: TITLES.at(-1) });
  await expect(last).not.toBeInViewport({ ratio: 1 });

  // Each click scrolls by one row of 8 tags; with up to 16 tags, one click reaches the end.
  await next.click();
  await expect(previous).toBeEnabled();
  await expect(last).toBeInViewport({ ratio: 1 });
  await expect(next).toBeDisabled();
});

test("the selected category is scrolled into view on load", async ({ page }) => {
  await page.goto(`/products?category=${created.at(-1)!.slug}`);
  const link = list(page).getByRole("link", { name: TITLES.at(-1) });
  await expect(link).toHaveAttribute("aria-current", "page");
  await expect(link).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Next categories" })).toBeDisabled();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("category tags show 4 across", async ({ page }) => {
    await page.goto("/products");
    const listBox = (await list(page).boundingBox())!;
    const boxes = await Promise.all((await list(page).getByRole("listitem").all()).map((tag) => tag.boundingBox()));
    const visible = boxes.filter((box) => box && box.x >= listBox.x - 1 && box.x + box.width <= listBox.x + listBox.width + 1);
    expect(visible).toHaveLength(4);
  });
});

test("service tags sit below the Discuss a project button and span the band", async ({ page }) => {
  await page.goto("/services");
  const services = page.getByRole("list", { name: "Services" });
  const listBox = (await services.boundingBox())!;
  const button = (await page.getByRole("main").getByRole("link", { name: "Discuss a project" }).first().boundingBox())!;
  expect(listBox.y).toBeGreaterThan(button.y + button.height);
  expect(listBox.width).toBeGreaterThan(1000);
});
