import { expect, test, type Page } from "@playwright/test";
import { FAKE_URL } from "./constants.mjs";
import { watchForErrors } from "./watch";

/**
 * The request flow, clicked through as a reader would: ask for a book on its
 * page, find the request in Activity, cancel it; and, as an owner, accept one
 * of two readers asking for the same book. The fake Supabase keeps requests as
 * state for this (request_copy, respond_request, cancel_request), with the real
 * functions' checks and messages, apart from copy status and the limits (see the fake). Credits and limits themselves are
 * tested against Postgres in the unit tests; this checks the pages are wired to them.
 *
 * It changes requests other tests read, so it runs in order and after every
 * other project (playwright.config.ts), and puts them back first.
 */
const REMAINS = "/browse/00000000-0000-4000-8000-000000000000"; // The Remains of the Day: a give, Aina's, not asked for yet
const THE_VEGETARIAN = "/browse/00000004-0000-4000-8000-000000000004"; // the fake says "no credit left" for it

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const res = await fetch(`${FAKE_URL}/__reset`, { method: "POST" });
  expect(res.ok).toBe(true);
});

/** One request in Activity, found by its book and the other reader's name. */
const requestItem = (page: Page, section: string, title: string, who: string) =>
  page
    .getByRole("region", { name: section })
    .getByRole("listitem")
    .filter({ hasText: title })
    .filter({ hasText: who });

test("ask for a book, see it in Activity, cancel it", async ({ page }) => {
  const watch = await watchForErrors(page);

  await page.goto(REMAINS);
  await page.getByRole("button", { name: "Request this book" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Request sent." })).toBeFocused();

  // Back on the page later, it remembers you asked.
  await page.reload();
  await expect(page.getByText("You've asked for this book. Waiting for the owner to answer.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Request this book" })).toHaveCount(0);

  await page.goto("/activity");
  const mine = requestItem(page, "Your requests", "The Remains of the Day", "Aina");
  await expect(mine).toBeVisible();
  await expect(mine.getByText("Waiting for Aina")).toBeVisible();
  await mine.getByRole("button", { name: "Cancel request: The Remains of the Day" }).click();

  // Cancelled: it leaves "Your requests" for "Earlier", and the book can be asked for again.
  await expect(requestItem(page, "Earlier", "The Remains of the Day", "Aina")).toBeVisible();
  await expect(mine).toHaveCount(0);
  await page.goto(REMAINS);
  await expect(page.getByRole("button", { name: "Request this book" })).toBeVisible();
  await watch.expectClean();
});

test("cancelled elsewhere, the book page shows the form again on Back (no stale \"Request sent.\")", async ({ page }) => {
  const watch = await watchForErrors(page);
  await page.goto(REMAINS);
  await page.getByRole("button", { name: "Request this book" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Request sent." })).toBeFocused();

  // Client-side: the tab bar to Activity, cancel there, then the browser's Back.
  await page.getByRole("navigation", { name: /^App/ }).getByRole("link", { name: /^Activity/ }).click();
  const mine = requestItem(page, "Your requests", "The Remains of the Day", "Aina");
  await mine.getByRole("button", { name: "Cancel request: The Remains of the Day" }).click();
  await expect(requestItem(page, "Earlier", "The Remains of the Day", "Aina").first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${REMAINS}$`));
  await expect(page.getByRole("button", { name: "Request this book" })).toBeVisible();
  await expect(page.getByText("Request sent.")).toHaveCount(0);
  await watch.expectClean();
});

test("left without cancelling, Back shows \"You've asked\", not the old \"Request sent.\"", async ({ page }) => {
  const watch = await watchForErrors(page);
  await page.goto(REMAINS);
  await page.getByRole("button", { name: "Request this book" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Request sent." })).toBeFocused();
  // A marker that only survives client-side navigation, to prove Back reused the hidden page.
  await page.evaluate(() => ((window as unknown as { stillHere: boolean }).stillHere = true));

  await page.getByRole("navigation", { name: /^App/ }).getByRole("link", { name: /^Activity/ }).click();
  await expect(requestItem(page, "Your requests", "The Remains of the Day", "Aina")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${REMAINS}$`));
  expect(await page.evaluate(() => (window as unknown as { stillHere?: boolean }).stillHere)).toBe(true);
  await expect(page.getByText("You've asked for this book. Waiting for the owner to answer.")).toBeVisible();
  await expect(page.getByText("Request sent.")).toHaveCount(0);

  // Leave it as it was for the next test.
  await page.goto("/activity");
  await requestItem(page, "Your requests", "The Remains of the Day", "Aina").getByRole("button", { name: "Cancel request: The Remains of the Day" }).click();
  await expect(requestItem(page, "Your requests", "The Remains of the Day", "Aina")).toHaveCount(0);
  await watch.expectClean();
});

test("a refused request says why, in the database's words", async ({ page }) => {
  const watch = await watchForErrors(page);
  await page.goto(THE_VEGETARIAN);
  await page.getByRole("button", { name: "Ask to borrow it" }).click();
  // (Next adds its own empty route-announcer alert, so find ours by its words.)
  await expect(page.getByRole("alert").filter({ hasText: "You need 1 available credit: list a book first." })).toBeVisible();
  // Still on the form, so they can try again later.
  await expect(page.getByRole("button", { name: "Ask to borrow it" })).toBeEnabled();
  await watch.expectClean();
});

test("an owner accepts one of two readers; the other can only be declined", async ({ page }) => {
  const watch = await watchForErrors(page);
  await page.goto("/activity");
  const nadia = requestItem(page, "Asked of you", "Educated", "Nadia");
  const hafiz = requestItem(page, "Asked of you", "Educated", "Hafiz");
  await expect(nadia.getByRole("button", { name: "Accept: Educated" })).toBeVisible();
  await expect(hafiz.getByRole("button", { name: "Accept: Educated" })).toBeVisible();

  await nadia.getByRole("button", { name: "Accept: Educated" }).click();

  // Nadia's request moves on to the handover; the book is now promised, so Hafiz can only be declined.
  await expect(nadia.getByRole("button", { name: "I handed it over: Educated" })).toBeVisible();
  await expect(hafiz.getByRole("button", { name: "Accept: Educated" })).toHaveCount(0);
  await expect(hafiz.getByRole("button", { name: "Decline: Educated" })).toBeVisible();
  await watch.expectClean();
});
