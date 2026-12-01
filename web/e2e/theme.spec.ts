import { expect, test } from "@playwright/test";

const html = (page: import("@playwright/test").Page) => page.locator("html");

test.describe("light and dark mode", () => {
  test("follows the phone's setting before the first paint", async ({ browser }) => {
    for (const scheme of ["dark", "light"] as const) {
      const context = await browser.newContext({ colorScheme: scheme });
      const page = await context.newPage();
      // Read the attribute as early as possible: it must already be right (no flash of the other theme).
      await page.goto("/", { waitUntil: "commit" });
      await page.waitForFunction(() => document.documentElement.hasAttribute("data-theme"));
      await expect(html(page)).toHaveAttribute("data-theme", scheme);
      await context.close();
    }
  });

  test("the toggle switches, remembers the choice, and works on every page", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Dark mode" });
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.click();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");

    // Remembered after a reload and on the app pages, even though the phone says light.
    await page.reload();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    await page.goto("/browse");
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    const appToggle = page.getByRole("button", { name: "Dark mode" });
    await expect(appToggle).toHaveAttribute("aria-pressed", "true");

    // And back.
    await appToggle.click();
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    await page.reload();
    await expect(html(page)).toHaveAttribute("data-theme", "light");
  });

  test("the browser bar colour follows the chosen theme, also after moving between pages", async ({ page }) => {
    const barColours = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].filter((m) => m.media === "all").map((m) => m.content),
      );
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.getByRole("button", { name: "Dark mode" }).click();
    await expect.poll(barColours).toEqual(["#15171f"]);

    // Next swaps the <head> on every navigation; the bar must stay dark (frame colour on app pages).
    await page.getByRole("link", { name: "The shelf", exact: true }).click();
    await expect(page).toHaveURL(/\/browse$/);
    await expect.poll(barColours).toEqual(["#0c0d12"]);
    // A page without the toggle on it: still right.
    await page.goto("/browse");
    await page.getByRole("link", { name: "Sign in", exact: true }).first().click();
    await expect(page).toHaveURL(/\/login/);
    await expect.poll(barColours).toEqual(["#2f4bc4"]);
    // And straight after a full load, before any click.
    await page.reload();
    await expect.poll(barColours).toEqual(["#2f4bc4"]);
  });
});
