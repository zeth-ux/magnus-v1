import { expect, test, type Locator, type Page } from "@playwright/test";
import { watchForErrors } from "./watch";

/**
 * Each tab, and something on it that only the data part of the page shows
 * (streamed in after the static shell), from the fake Supabase's data. Waiting
 * for it means a failed query or bad data can't slip past while the shell looks fine.
 */
const TABS: { label: string; short: string; path: string; data: (p: Page) => Locator; onlyAttached?: boolean }[] = [
  // On a phone the shelf shows most books as spines turned away, so "on the page" is the check here.
  { label: "Browse", short: "Browse", path: "/browse", data: (p) => p.getByText("Circe").first(), onlyAttached: true },
  { label: "My shelf", short: "Shelf", path: "/shelf", data: (p) => p.getByText("Educated").first() },
  { label: "Add a book", short: "Add", path: "/add", data: (p) => p.getByRole("button", { name: "Scan barcode" }) },
  // The meet-up card on an accepted give.
  { label: "Activity", short: "Activity", path: "/activity", data: (p) => p.getByText("Jungang station, exit 2").first() },
  // The library card's history streams in last; "Educated" earned the starter credit.
  { label: "Me", short: "Me", path: "/me", data: (p) => p.getByText(/Starter credit for listing .Educated./) },
];

/** The desktop nav, or the phone's bottom tab bar (short labels), whichever this device shows. */
const appNav = (page: Page) => page.getByRole("navigation", { name: /^App/ }).filter({ visible: true });
const tabLink = (page: Page, tab: (typeof TABS)[number]) =>
  appNav(page).getByRole("link", { name: new RegExp(`^(${tab.label}|${tab.short})\\b`) });
const shows = (page: Page, tab: (typeof TABS)[number]) =>
  tab.onlyAttached ? expect(tab.data(page)).toBeAttached() : expect(tab.data(page)).toBeVisible();

test.describe("signed in", () => {
  for (const tab of TABS) {
    test(`${tab.label} opens and shows its data`, async ({ page }) => {
      const watch = await watchForErrors(page);
      await page.goto(tab.path);
      await expect(page).toHaveURL(new RegExp(`${tab.path}$`));
      await shows(page, tab);
      await expect(tabLink(page, tab)).toHaveAttribute("aria-current", "page");
      await watch.expectClean();
    });
  }

  test("the tabs move between pages", async ({ page }) => {
    await page.goto("/browse");
    for (const tab of TABS.slice(1)) {
      await tabLink(page, tab).click();
      await expect(page).toHaveURL(new RegExp(`${tab.path}$`));
      await shows(page, tab);
    }
  });

  test("Activity says how many requests are waiting for you", async ({ page }) => {
    await page.goto("/activity");
    // The fake Supabase says 2 (my_waiting_count); this is what a screen reader hears.
    await expect(tabLink(page, TABS[3])).toHaveAccessibleName(/2 waiting for you/);
  });

  test("a meet-up can be filled with one tap: a public place and a common time", async ({ page }) => {
    const watch = await watchForErrors(page);
    await page.goto("/activity");
    // The accepted give (Normal People) has Danial's suggestion; open "Suggest another" (nothing is sent).
    await page.getByRole("button", { name: "Suggest another: Normal People" }).click();
    const card = page.getByRole("listitem").filter({ hasText: "Normal People" });
    const where = card.getByLabel("Where");
    const when = card.getByLabel("When (Korea time)");

    // Each card's choices are named after its book (more than one card can be open).
    const places = page.getByRole("group", { name: "Public places (Normal People)" });
    const ansan = places.getByRole("button", { name: "Ansan station", exact: true });
    await ansan.click();
    await expect(where).toHaveValue("Ansan station");
    await expect(ansan).toHaveAttribute("aria-pressed", "true");

    const times = page.getByRole("group", { name: "Common times (Normal People)" });
    const tomorrow = times.getByRole("button", { name: "Tomorrow, 6 pm" });
    await tomorrow.click();
    await expect(when).toHaveValue(/T18:00$/);
    await expect(tomorrow).toHaveAttribute("aria-pressed", "true");
    // Tapping the pressed one again clears it.
    await tomorrow.click();
    await expect(when).toHaveValue("");
    await expect(tomorrow).toHaveAttribute("aria-pressed", "false");
    await tomorrow.click();
    // Typing still works, and the choice lets go.
    await where.fill("Gojan station, exit 1");
    await expect(ansan).toHaveAttribute("aria-pressed", "false");

    // A refused suggestion (too short a place: the server says so, nothing is sent on) keeps both fields.
    await where.fill("A");
    await card.getByRole("button", { name: "Suggest this" }).click();
    await expect(card.getByRole("alert")).toHaveText(/2 to 80 characters/);
    await expect(where).toHaveValue("A");
    await expect(when).toHaveValue(/T18:00$/);
    await expect(tomorrow).toHaveAttribute("aria-pressed", "true");
    await watch.expectClean();
  });

  test("sharing a book signed in sends no owner name, no note, and only a public area", async ({ page }) => {
    const watch = await watchForErrors(page);
    await page.addInitScript(() => {
      (window as unknown as { shared: unknown[] }).shared = [];
      navigator.share = async (data?: ShareData) => {
        (window as unknown as { shared: unknown[] }).shared.push(data);
      };
    });
    // The Remains of the Day: Aina's, with a note, in an area that isn't on the public list.
    await page.goto("/browse/00000000-0000-4000-8000-000000000000");
    await expect(page.getByText(/From Aina/)).toBeVisible();
    await page.getByRole("button", { name: "Share this book" }).click();
    const shared = await page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared);
    expect(shared).toHaveLength(1);
    const all = JSON.stringify(shared[0]);
    expect(all).not.toContain("Aina");
    expect(all).not.toContain("4 bus");
    expect(all).not.toContain("Near Hanyang ERICA");
    expect(shared[0].text).toContain("giving it away, in Ansan.");
    await watch.expectClean();
  });
});

