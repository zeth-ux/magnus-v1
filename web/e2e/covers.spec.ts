import { expect, test, type Page } from "@playwright/test";
import { watchForErrors } from "./watch";

/**
 * Real book covers. The browser asks our image optimiser (/_next/image) for
 * them; here the test answers those requests itself, so nothing depends on
 * Open Library being reachable. In the fake Supabase only Pachinko has a
 * valid ISBN (9780000000002), so only it can have a real cover.
 */
const PACHINKO = "/browse/00000002-0000-4000-8000-000000000002";

/** A stand-in cover image: a 200 x 300 picture. */
const COVER = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><rect width="200" height="300" fill="#2b6b4f"/><text x="20" y="60" font-size="24" fill="#fff">Real cover</text></svg>`;

async function answerCovers(page: Page, found: boolean) {
  const asked: string[] = [];
  await page.route("**/_next/image**", (route) => {
    const source = new URL(route.request().url()).searchParams.get("url") ?? "";
    asked.push(source);
    if (found && source.startsWith("https://covers.openlibrary.org/b/isbn/9780000000002")) {
      return route.fulfill({ status: 200, contentType: "image/svg+xml", body: COVER });
    }
    return route.fulfill({ status: 404, body: "" });
  });
  return asked;
}

test.describe("real book covers", () => {
  test("a book with a cover shows it (with its Give/Lend label) on Browse and on its page", async ({ page }) => {
    const watch = await watchForErrors(page);
    const asked = await answerCovers(page, true);

    await page.goto(PACHINKO);
    const poster = page.locator("img.real-cover").first();
    await expect(poster).toBeVisible();
    await expect(poster).toHaveCSS("opacity", "1");
    await expect(page.getByText("Lend", { exact: true }).first()).toBeAttached();
    // Asked through our own optimiser, from Open Library by ISBN: never straight from the browser.
    expect(asked.some((u) => u.startsWith("https://covers.openlibrary.org/b/isbn/9780000000002-L.jpg"))).toBe(true);

    await page.goto("/browse");
    await expect(page.locator("img.real-cover").first()).toBeAttached();
    // Books with made-up ISBNs never ask for a cover at all.
    expect(asked.every((u) => u.includes("9780000000002"))).toBe(true);
    await watch.expectClean();
  });

  test("when no cover can be found, the printed cover stays and no broken image shows", async ({ page }) => {
    const watch = await watchForErrors(page);
    await answerCovers(page, false);
    await page.goto(PACHINKO);
    await expect(page.locator(".print-cover").first()).toBeVisible();
    // Tried, failed, gone: no <img> left behind to show a broken-image icon.
    await expect(page.locator("img.real-cover")).toHaveCount(0);
    await watch.expectClean();
  });
});
