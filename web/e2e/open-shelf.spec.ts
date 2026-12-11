import { expect, test } from "@playwright/test";
import { GOOD_CODE } from "./constants.mjs";
import { watchForErrors } from "./watch";

/** Circe, listed by Hafiz at Jungang station in the fake Supabase. */
const CIRCE = "/browse/00000001-0000-4000-8000-000000000001";
/** Things only signed-in readers may see: owners' names and their notes. */
const PRIVATE = /Aina|Hafiz|Sofea|Danial|Mei|Zarith|on the 4 bus|worth every page/;

test.describe("the open shelf, signed out", () => {
  test("anyone can browse the shelf, without seeing who owns what", async ({ page }) => {
    const watch = await watchForErrors(page);
    await page.goto("/browse");
    await expect(page).toHaveURL(/\/browse$/);
    await expect(page.getByText("Pachinko").first()).toBeAttached();
    await expect(page.getByRole("complementary", { name: "Sign in" })).toContainText("Sign in to ask its owner");
    await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
    await expect(page.getByText("a reader").first()).toBeAttached();
    expect(await page.locator("body").innerText()).not.toMatch(PRIVATE);
    await watch.expectClean();
  });

  test("a book's page shows the book and the area, then signing in comes back to it", async ({ page }) => {
    const watch = await watchForErrors(page);
    await page.goto(CIRCE);
    await expect(page.getByRole("heading", { level: 1, name: "Circe" })).toBeVisible();
    await expect(page.getByText("From a reader in Jungang station")).toBeVisible();
    expect(await page.locator("body").innerText()).not.toMatch(PRIVATE);
    // The app bar's Sign in also comes back to this book.
    await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toHaveAttribute("href", /next=%2Fbrowse%2F00000001/);

    await page.getByRole("link", { name: "Sign in to ask for this book" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Fbrowse%2F/);
    await page.getByLabel("Email").fill("reader@example.com");
    await page.getByRole("button", { name: "Email me a code" }).click();
    await page.getByLabel("Code from the email").fill(GOOD_CODE);
    await page.getByRole("button", { name: "Sign in" }).click();

    // Back on the same book, signed in: now it says who has it.
    await expect(page).toHaveURL(new RegExp(`${CIRCE}$`));
    await expect(page.getByRole("heading", { level: 1, name: "Circe" })).toBeVisible();
    await expect(page.getByText(/From Hafiz/)).toBeVisible();
    await watch.expectClean();
  });

  test("the wishlist filter asks you to sign in", async ({ page }) => {
    await page.goto("/browse?mode=wish");
    await expect(page.getByText("Sign in to see which books on your wishlist are on the shelf.")).toBeVisible();
  });

  for (const path of ["/shelf", "/add", "/activity"]) {
    test(`${path} still needs an account`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}`));
    });
  }

  const PACHINKO = "/browse/00000002-0000-4000-8000-000000000002";

  test("share a book: the phone's share sheet gets the title, the area and the link, never the owner", async ({ page }) => {
    const watch = await watchForErrors(page);
    // Chromium on Linux has no share sheet: stand one in that records what it's given.
    await page.addInitScript(() => {
      (window as unknown as { shared: unknown[] }).shared = [];
      navigator.share = async (data?: ShareData) => {
        (window as unknown as { shared: unknown[] }).shared.push(data);
      };
    });
    await page.goto(`${PACHINKO}?from=somewhere`);
    await page.getByRole("button", { name: "Share this book" }).click();
    const shared = await page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared);
    expect(shared).toHaveLength(1);
    expect(shared[0].url).toBe(new URL(PACHINKO, page.url()).href);
    expect(shared[0].title).toBe("Pachinko · Bayu");
    expect(shared[0].text).toContain("lending it, in Sangnok-su");
    expect(JSON.stringify(shared[0])).not.toContain("Sofea");
    await watch.expectClean();
  });

  test("share a book without a share sheet: the link is copied", async ({ page, context }) => {
    const watch = await watchForErrors(page);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(PACHINKO);
    expect(await page.evaluate(() => typeof navigator.share)).toBe("undefined");
    await page.getByRole("button", { name: "Share this book" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Link copied. Paste it in a chat." })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(PACHINKO, page.url()).href);
    await watch.expectClean();
  });

  test("a shared link previews with the book's title and the Bayu picture in the page head, for chat apps' preview bots", async ({ request }) => {
    // WhatsApp's, and KakaoTalk's and LINE's (they send facebookexternalhit, which Next already knows).
    for (const agent of ["WhatsApp/2.23.20.0 A", "facebookexternalhit/1.1; kakaotalk-scrap/1.0; +https://devtalk.kakao.com/", "facebookexternalhit/1.1;line-poker/1.0"]) {
      const html = await (await request.get(PACHINKO, { headers: { "user-agent": agent } })).text();
      const head = html.slice(0, html.indexOf("</head>"));
      expect(head, agent).toContain("<title>Pachinko · Bayu</title>");
      expect(head, agent).toContain('<meta property="og:title" content="Pachinko · Bayu"/>');
      expect(head, agent).toContain("To lend, in Sangnok-su.");
      // The card and its picture are kept (a page's own openGraph replaces the layout's).
      expect(head, agent).toMatch(/<meta property="og:image" content="[^"]+\/opengraph-image"\/>/);
      expect(head, agent).toContain('<meta property="og:site_name" content="Bayu"/>');
      expect(head, agent).toMatch(/<meta name="twitter:image" content="[^"]+\/opengraph-image"\/>/);
      expect(head, agent).not.toContain("Sofea");
    }
  });
});
