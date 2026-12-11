import { expect, test } from "@playwright/test";
import { watchForErrors } from "./watch";

test.describe("landing page", () => {
  test("renders the shelf from Supabase, the sections and the footer, with no errors", async ({ page }) => {
    const watch = await watchForErrors(page);
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // A title only the fake Supabase has (public_shelf), not one of the built-in sample books.
    await expect(page.getByText("The Vegetarian").first()).toBeAttached();
    await expect(page.getByRole("heading", { name: /How a book moves/ })).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();
    await watch.expectClean();
  });

  test("the next and previous arrows move along the shelf", async ({ page }) => {
    await page.goto("/");
    // The shelf announces the book it stops on.
    const announced = page.locator(".turning-shelf [aria-live='polite']");
    await page.getByRole("button", { name: "Next book" }).click();
    await expect(announced).not.toBeEmpty();
    const first = (await announced.textContent()) ?? "";
    await page.getByRole("button", { name: "Next book" }).click();
    await expect(announced).not.toHaveText(first);
    await page.getByRole("button", { name: "Previous book" }).click();
    await expect(announced).toHaveText(first);
  });

  test("its link preview carries the whole Bayu card", async ({ request }) => {
    const html = await (await request.get("/", { headers: { "user-agent": "WhatsApp/2.23.20.0 A" } })).text();
    const head = html.slice(0, html.indexOf("</head>"));
    for (const tag of ['property="og:site_name" content="Bayu"', 'property="og:type" content="website"', 'property="og:locale" content="en_GB"', 'property="og:title"', 'property="og:image"']) {
      expect(head).toContain(tag);
    }
  });
});

