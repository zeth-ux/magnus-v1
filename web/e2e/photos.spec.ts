import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { watchForErrors } from "./watch";

/**
 * Mood photos (content/photos.ts). The browser asks our image optimiser for
 * them; the test answers those requests itself, so nothing depends on
 * Unsplash. When a photo can't load, its whole plate (and credit) goes away.
 */
const PHOTO = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#8a5a2b"/></svg>`;

async function answerPhotos(page: Page, found: boolean) {
  const asked: string[] = [];
  await page.route("**/_next/image**", (route) => {
    const source = new URL(route.request().url()).searchParams.get("url") ?? "";
    asked.push(source);
    if (found && source.startsWith("https://images.unsplash.com/")) {
      return route.fulfill({ status: 200, contentType: "image/svg+xml", body: PHOTO });
    }
    return route.fulfill({ status: 404, body: "" });
  });
  return asked;
}

test.describe("mood photos", () => {
  test("the landing's closing shows the used-books photo with its credit", async ({ page }) => {
    const watch = await watchForErrors(page);
    const asked = await answerPhotos(page, true);
    await page.goto("/");
    const credit = page.getByRole("link", { name: "Waldemar Brandt, Unsplash" });
    await credit.scrollIntoViewIfNeeded();
    await expect(credit).toBeVisible();
    await expect(credit).toHaveAttribute("href", "https://unsplash.com/photos/book-lot-NJgb9F2L0ik");
    // Loaded for real (a broken image is "complete" too, with naturalWidth 0).
    await expect.poll(() => page.locator("figure.mood-photo img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    expect(asked.some((u) => u.startsWith("https://images.unsplash.com/photo-1552767057-7574a2aa6dc7?w=1600"))).toBe(true);
    await watch.expectClean();
  });

  test("a search with no match shows the open-book photo beside the words", async ({ page }) => {
    const watch = await watchForErrors(page);
    await answerPhotos(page, true);
    await page.goto("/browse?q=zzzz-no-such-book");
    await expect(page.getByText("Nothing on the shelf matches")).toBeVisible();
    await expect(page.getByRole("link", { name: "Yannick Pulver, Unsplash" })).toBeVisible();
    await watch.expectClean();
  });

  test("when a photo can't load, its plate and credit disappear", async ({ page }) => {
    const watch = await watchForErrors(page);
    await answerPhotos(page, false);
    // (Not the 404 page: its own 404 status is a console error the watcher would count.)
    await page.goto("/browse?q=zzzz-no-such-book");
    await expect(page.getByText("Nothing on the shelf matches")).toBeVisible();
    await expect(page.locator("figure.mood-photo")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Unsplash/ })).toHaveCount(0);
    await watch.expectClean();
  });

  test("the 404 page shows the book-aisle photo", async ({ page }) => {
    // No error watcher here: the page's own 404 status is logged as a console error.
    await answerPhotos(page, true);
    await page.goto("/no-such-page");
    await expect(page.getByRole("heading", { name: "This page blew away." })).toBeVisible();
    await expect(page.getByRole("link", { name: "Dan Wayman, Unsplash" })).toBeVisible();
  });

  // The a11y suite answers every image with 404, so the plates are gone there; check them (credit contrast included) here.
  for (const scheme of ["light", "dark"] as const) {
    for (const path of ["/", "/browse?q=zzzz-no-such-book"]) {
      test(`${path} with its photo passes WCAG A/AA checks in ${scheme} mode`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await answerPhotos(page, true);
        await page.goto(path);
        await expect(page.locator("figure.mood-photo")).toHaveCount(1);
        await page.waitForLoadState("networkidle");
        const results = await new AxeBuilder({ page }).include("figure.mood-photo").withTags(["wcag2a", "wcag2aa"]).analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
        expect(results.passes.length).toBeGreaterThan(0);
      });
    }
  }
});
