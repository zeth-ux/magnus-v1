import { expect, type Page } from "@playwright/test";

/**
 * Collects what goes wrong on a page while a test runs: uncaught errors, and
 * console errors (our error boundary logs "[page error]" instead of throwing;
 * Chromium also logs Content-Security-Policy violations there).
 */
export async function watchForErrors(page: Page) {
  // Book covers and mood photos come from the internet (Open Library, Unsplash, through
  // /_next/image); tests mustn't. Answer "not found" unless a test sets its own answer (a later page.route wins).
  await page.route("**/_next/image**", (route) => route.fulfill({ status: 404, body: "" }));
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    // A cover or photo that isn't found (404) is expected: the printed cover stays (real-cover.tsx),
    // the photo's plate goes away (mood-photo.tsx).
    // Anything else from the image optimiser (400 "not allowed", 500) is a real problem.
    if (m.location().url.includes("/_next/image") && m.text().includes("404")) return;
    problems.push(`console error: ${m.text()}`);
  });
  return {
    /** No crash screen, no uncaught error, nothing in the console. */
    async expectClean() {
      await expect(page.getByRole("heading", { name: /A gust knocked this over/ })).toHaveCount(0);
      expect(problems).toEqual([]);
    },
  };
}
