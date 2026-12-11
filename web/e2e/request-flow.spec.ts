import { expect, test, type Page } from "@playwright/test";
import { FAKE_URL } from "./constants.mjs";
import { watchForErrors } from "./watch";

/**
 * The request flow, clicked through as a reader would: ask for a book on its
 * page, find the request in Activity, cancel it; and, as an owner, accept one
 * of two readers asking for the same book. The fake Supabase keeps requests as
 * state for this (requests, meet-ups, "more time" asks, ratings), changed through the
 * same functions, with their checks and messages apart from credits, limits and copy
 * status (see the fake). The other reader is played through the fake (POST /__as). Credits and limits themselves are
 * tested against Postgres in the unit tests; this checks the pages are wired to them.
 *
 * It changes requests other tests read, so it runs in order and after every
 * other project (playwright.config.ts), and puts them back first.
 */
const REMAINS = "/browse/00000000-0000-4000-8000-000000000000"; // The Remains of the Day: a give, Aina's, not asked for yet
const THE_VEGETARIAN = "/browse/00000004-0000-4000-8000-000000000004"; // the fake says "no credit left" for it
const PACHINKO_ID = "00000002-0000-4000-8000-000000000002"; // a lend (2 months), Sofea's, used only by the lend test

/** A date n days from today in Korea (the app and database count days in Seoul). */
const seoulDate = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date(Date.now() + n * 86_400_000));

/** Play the other reader: call a database function as them, through the fake. */
async function as(who: "other", fn: string, args: Record<string, unknown>) {
  const res = await fetch(`${FAKE_URL}/__as`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ as: who, fn, args }) });
  expect(res.ok, `${fn} as ${who}: ${await res.clone().text()}`).toBe(true);
  return res.json();
}

/** What the fake holds now, to find the id of something just made. */
type Held = { requests: { id: string; copy_id: string; status: string; return_by: string | null; requester_received: boolean }[]; meetups: { id: string; request_id: string; status: string }[]; extensions: { id: string; request_id: string; status: string }[] };
const held = async (): Promise<Held> => (await fetch(`${FAKE_URL}/__state`)).json();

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

test("a lend, start to finish: ask, meet up, hand over, more time, give it back, rate it", async ({ page }) => {
  const watch = await watchForErrors(page);
  // Worked out once, so a Seoul midnight mid-test can't shift them.
  const due = seoulDate(14);
  const later = seoulDate(21);
  const meetDay = seoulDate(3);

  // Ask to borrow Pachinko for two weeks.
  await page.goto(`/browse/${PACHINKO_ID}`);
  await page.getByLabel("I'll return it by").fill(due);
  await page.getByRole("button", { name: "Ask to borrow it" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Request sent." })).toBeFocused();
  const asked = (await held()).requests.find((r) => r.copy_id === PACHINKO_ID && r.status === "requested");
  if (!asked) throw new Error("the fake has no new request for Pachinko");
  expect(asked.return_by).toBe(due);
  const id = asked.id;

  // Sofea accepts. Activity: suggest a meet-up; she suggests another; agree to hers.
  await as("other", "respond_request", { p_request: id, p_accept: true });
  await page.goto("/activity");
  const loan = requestItem(page, "Your requests", "Pachinko", "Sofea");
  await expect(loan.getByText("No place or time yet. Suggest one.")).toBeVisible();
  await loan.getByLabel("Where").fill("Sangnok-su station, exit 1");
  await loan.getByLabel("When (Korea time)").fill(`${meetDay}T18:30`);
  await loan.getByRole("button", { name: "Suggest this" }).click();
  await expect(loan.getByText("You suggested this. Waiting for Sofea.")).toBeVisible();

  await as("other", "propose_meetup", { p_request: id, p_place: "Ansan station, exit 3", p_at: new Date(Date.now() + 4 * 86_400_000).toISOString() });
  await page.reload();
  await expect(loan.getByText("Sofea suggested this.")).toBeVisible();
  await loan.getByRole("button", { name: "Sounds good: Pachinko" }).click();
  await expect(loan.getByText("Agreed by both of you.")).toBeVisible();
  await expect(loan.getByText(/^Ansan station, exit 3 · /)).toBeVisible();

  // The agreed meet-up goes into my calendar: a calendar file, at the place, with a reminder.
  const meetupLink = loan.getByRole("link", { name: "Add to calendar (meet-up for Pachinko)" });
  const meetupIcs = await page.request.get((await meetupLink.getAttribute("href")) ?? "");
  expect(meetupIcs.headers()["content-type"]).toBe("text/calendar; charset=utf-8");
  expect(meetupIcs.headers()["cache-control"]).toBe("private, no-store");
  // Opened, not downloaded: phones offer "Add to Calendar" for it.
  expect(meetupIcs.headers()["content-disposition"]).toMatch(/^inline; /);
  const meetupText = await meetupIcs.text();
  expect(meetupText).toContain("LOCATION:Ansan station\\, exit 3");
  expect(meetupText).toContain("SUMMARY:Bayu: meet Sofea to pick up Pachinko");
  expect(meetupText).toContain(`UID:${id}-handover@bayu`);
  expect(meetupText).toMatch(/\r\nSEQUENCE:\d{10}\r\n/);
  await expect(loan.getByText("Changed the plan? Add it again and your calendar updates.")).toBeVisible();

  // The handover: both tap. Only then is it on loan.
  await loan.getByRole("button", { name: "I've got the book: Pachinko" }).click();
  await expect(loan.getByRole("button", { name: "I've got the book: Pachinko" })).toHaveCount(0);
  // My tap is saved, but it's on loan only once Sofea has tapped too.
  expect((await held()).requests.find((r) => r.id === id)).toMatchObject({ status: "accepted", requester_received: true });
  await as("other", "confirm_handover", { p_request: id });
  await page.reload();
  await expect(loan.getByRole("button", { name: "I returned it: Pachinko" })).toBeVisible();
  const dueIcs = await (await page.request.get(`/activity/calendar?request=${id}&what=due`)).text();
  expect(dueIcs).toContain(`DTSTART;VALUE=DATE:${due.replace(/-/g, "")}`);
  expect(dueIcs).toContain("SUMMARY:Bayu: return Pachinko to Sofea");
  await expect(loan.getByRole("link", { name: "Add the due date to my calendar (Pachinko)" })).toBeVisible();

  // More time: ask for a week longer; Sofea agrees; the due date moves.
  await loan.getByRole("button", { name: /^Ask for more time/ }).click();
  await loan.getByLabel("Keep it until").fill(later);
  await loan.getByRole("button", { name: /^Ask Sofea/ }).click();
  await expect(loan.getByText(/You asked to keep it until .+\. Waiting for Sofea\./)).toBeVisible();
  const ask = (await held()).extensions.find((e) => e.request_id === id && e.status === "asked");
  if (!ask) throw new Error("the fake has no open ask for Pachinko");
  await as("other", "answer_extension", { p_extension: ask.id, p_approve: true });
  await page.reload();
  await expect(loan.getByText(/^Sofea agreed: it's now due /)).toBeVisible();
  expect((await held()).requests.find((r) => r.id === id)?.return_by).toBe(later);
  // Added again, the due date has moved, with a higher SEQUENCE so calendars take it as an update.
  const sequence = (ics: string) => Number(/SEQUENCE:(\d+)/.exec(ics)?.[1]);
  const movedIcs = await (await page.request.get(`/activity/calendar?request=${id}&what=due`)).text();
  expect(movedIcs).toContain(`DTSTART;VALUE=DATE:${later.replace(/-/g, "")}`);
  expect(sequence(movedIcs)).toBeGreaterThan(sequence(dueIcs));

  // Giving it back: both confirm; it moves to Earlier, where the handover can be rated.
  await loan.getByRole("button", { name: "I returned it: Pachinko" }).click();
  await expect(loan.getByRole("button", { name: "I returned it: Pachinko" })).toHaveCount(0);
  await as("other", "confirm_return", { p_request: id });
  await page.reload();
  await expect(loan).toHaveCount(0);
  const done = requestItem(page, "Earlier", "Pachinko", "Sofea");
  const rating = done.getByRole("group", { name: "How was the handover with Sofea? (Pachinko)" });
  await rating.getByRole("button", { name: /Went well/ }).click();
  await expect(done.getByText("Thanks, saved.")).toBeVisible();
  await expect(rating.getByRole("button", { name: /Went well/ })).toHaveAttribute("aria-pressed", "true");
  await watch.expectClean();
});

test("calendar files only for what exists, and only for the two readers", async ({ page }) => {
  // Not a loan (Normal People is a give): no due date. A bad link: refused.
  const give = "a0000003-0000-4000-8000-000000000000";
  expect((await page.request.get(`/activity/calendar?request=${give}&what=due`)).status()).toBe(404);
  // Its meet-up was suggested, not agreed: nothing to add yet.
  expect((await page.request.get(`/activity/calendar?request=${give}&what=meetup`)).status()).toBe(404);
  expect((await page.request.get(`/activity/calendar?request=${give}&what=everything`)).status()).toBe(400);
  expect((await page.request.get(`/activity/calendar?request=not-an-id&what=due`)).status()).toBe(400);
  // Someone else's request (the fake answers as if Row Level Security hid it).
  expect((await page.request.get(`/activity/calendar?request=f0000000-0000-4000-8000-000000000000&what=due`)).status()).toBe(404);
});

