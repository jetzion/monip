import { expect, test, type Page } from "@playwright/test";

/** Opens the first product in the catalog that has more than one image. */
async function openProductWithGallery(page: Page) {
  await page.goto("/products");
  const hrefs = await page.locator('main a[href^="/products/"]').evaluateAll((links) =>
    [...new Set(links.map((link) => link.getAttribute("href")))].filter(Boolean),
  );
  for (const href of hrefs) {
    await page.goto(href!);
    if ((await page.getByRole("button", { name: /^Show image:/ }).count()) > 1) return;
  }
  throw new Error("No product with more than one image");
}

test("the main product image opens enlarged, zooms, steps through the gallery, and closes", async ({ page }, testInfo) => {
  await openProductWithGallery(page);
  await page.getByRole("button", { name: /^Enlarge image:/ }).click();

  const dialog = page.getByRole("dialog", { name: /^Product image:/ });
  await expect(dialog).toBeVisible();
  const box = (await dialog.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(Math.round((box.width / viewport.width) * 100)).toBe(70);
  expect(Math.round((box.height / viewport.height) * 100)).toBe(70);
  await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
  const counter = dialog.getByText(/^1 \/ \d+/);
  await expect(counter).toBeVisible();
  const photo = dialog.getByRole("img");
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("lightbox.png") });

  const fitted = await photo.boundingBox();
  await photo.click();
  const zoom = dialog.getByRole("button", { name: "Zoom" });
  await expect(zoom).toHaveAttribute("aria-pressed", "true");
  expect((await photo.boundingBox())!.width).toBeGreaterThan(fitted!.width);
  await page.screenshot({ path: testInfo.outputPath("lightbox-zoomed.png") });
  await zoom.click();
  await expect(zoom).toHaveAttribute("aria-pressed", "false");

  await dialog.getByRole("button", { name: "Next image" }).click();
  await expect(dialog.getByText(/^2 \/ \d+/)).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(counter).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden");

  // A click on the dimmed page outside the panel closes it too.
  await page.getByRole("button", { name: /^Enlarge image:/ }).click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(10, 10);
  await expect(dialog).toBeHidden();
});

test("on a phone the enlarged image fills the screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openProductWithGallery(page);
  await page.getByRole("button", { name: /^Enlarge image:/ }).click();
  const box = (await page.getByRole("dialog", { name: /^Product image:/ }).boundingBox())!;
  expect(box).toMatchObject({ x: 0, y: 0, width: 390, height: 844 });
});
