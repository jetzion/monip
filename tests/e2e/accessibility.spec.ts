import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { publishedProducts, publishedStories } from "./published-content";

/** WCAG 2.x A/AA rules, including 2.2. */
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectNoViolations(page: Page) {
  // Let entrance animations (menu, chat panel) finish so axe checks final colours; endless and
  // scroll-linked ones (aurora, header) and the hero slideshow, which starts a new animation for
  // every image, never finish, so they are skipped.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) =>
          a.playState !== "running" ||
          a.timeline !== document.timeline ||
          a.effect?.getTiming().iterations === Infinity ||
          Boolean((a.effect as KeyframeEffect | null)?.target?.closest("[data-hero-slide]")),
      ),
  );
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const summary = violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    targets: v.nodes.map((n) => n.target.join(" ")).slice(0, 5),
  }));
  expect(summary).toEqual([]);
}

const PAGES = [
  "/",
  "/products",
  "/products?q=zzzz-no-match",
  "/services",
  "/success-stories",
  "/about",
  "/clients",
  "/privacy",
  "/contact",
  "/does-not-exist",
  "/products/does-not-exist",
];

for (const path of PAGES) {
  test(`no WCAG violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expectNoViolations(page);
  });
}

const CONTENT_PAGES: Record<string, (request: APIRequestContext) => Promise<string>> = {
  "a product category": async (request) => `/products?category=${(await publishedProducts(request))[0].category.slug}`,
  "a product": async (request) => `/products/${(await publishedProducts(request))[0].slug}`,
  "a success story": async (request) => `/success-stories/${(await publishedStories(request))[0].slug}`,
};

for (const [name, pathOf] of Object.entries(CONTENT_PAGES)) {
  test(`no WCAG violations on ${name}`, async ({ page, request }) => {
    const response = await page.goto(await pathOf(request));
    expect(response?.status()).toBe(200);
    await expectNoViolations(page);
  });
}

test("no WCAG violations with the chat panel open on desktop", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Chat with us" }).click();
  await expectNoViolations(page);
});

test("no WCAG violations in the inquiry form error state", async ({ page }) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: "Send inquiry" }).click();
  await expect(page.getByText("Check the highlighted fields.")).toBeVisible();
  await expectNoViolations(page);
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("no WCAG violations with the menu open", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    await expectNoViolations(page);
  });

  test("no WCAG violations with the chat panel open", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Chat with us" }).click();
    await expectNoViolations(page);
  });
});
