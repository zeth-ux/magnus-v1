import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * WCAG 2 A/AA checks (contrast included) in light and dark mode: every main
 * page, and the states you only see after a click (axe only sees what's open).
 * Dark mode flips most colours, so this is what keeps both themes readable.
 */
const PAGES = [
  "/",
  "/browse",
  // Pachinko: a lend nobody has asked for, so axe sees the request form (date, hint, button).
  "/browse/00000002-0000-4000-8000-000000000002",
  "/shelf",
  "/add",
  "/activity",
  "/me",
  "/wishlist",
  "/feedback",
  "/report",
  "/privacy",
  "/no-such-page",
];

/** Things that only appear after a click. */
const OPENED: { name: string; path: string; open: (page: Page) => Promise<void> }[] = [
  {
    name: "the landing book sheet",
    path: "/",
    open: async (page) => {
      await page.locator(".ts-open").click();
      await expect(page.getByRole("dialog")).toBeVisible();
    },
  },
  {
    name: "taking a book off the shelf (confirm step)",
    path: "/shelf",
    open: async (page) => {
      await page.getByRole("button", { name: /^Take off the shelf/ }).first().click();
      await expect(page.getByRole("button", { name: /^Yes, take it off/ }).first()).toBeVisible();
    },
  },
  {
    name: "the barcode scanner",
    path: "/add",
    open: async (page) => {
      // The test browser's stand-in camera: the preview, the guide box and the status line.
      await page.getByRole("button", { name: "Scan barcode" }).click();
      await expect(page.getByLabel("Camera preview")).toBeVisible();
      await expect(page.getByRole("button", { name: "Close the camera" })).toBeVisible();
    },
  },
];

async function expectAccessible(page: Page) {
  await page.waitForLoadState("networkidle");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const problems = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  expect(problems).toEqual([]);
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} mode`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      // No internet in tests: book covers answer "not found", so the printed covers are what axe checks.
      await page.route("**/_next/image**", (route) => route.fulfill({ status: 404, body: "" }));
    });

    for (const path of PAGES) {
      test(`${path} passes WCAG A/AA checks`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("data-theme", scheme);
        await expectAccessible(page);
      });
    }

    for (const o of OPENED) {
      test(`${o.name} passes WCAG A/AA checks`, async ({ page }) => {
        await page.goto(o.path);
        await page.waitForLoadState("networkidle");
        await o.open(page);
        await expectAccessible(page);
      });
    }

    test.describe("signed out", () => {
      test.use({ storageState: { cookies: [], origins: [] } });
      for (const path of ["/login", "/browse"]) {
        test(`${path} (signed out) passes WCAG A/AA checks`, async ({ page }) => {
          await page.goto(path);
          await expectAccessible(page);
        });
      }
      test("the code step of sign-in passes WCAG A/AA checks", async ({ page }) => {
        await page.goto("/login");
        await page.getByLabel("Email").fill("reader@example.com");
        await page.getByRole("button", { name: "Email me a code" }).click();
        await page.getByLabel("Code from the email").fill("000000");
        await page.getByRole("button", { name: "Sign in" }).click();
        await expect(page.locator("#code-error")).toBeVisible();
        await expectAccessible(page);
      });
    });
  });
}
