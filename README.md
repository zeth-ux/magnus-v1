# Bayu 🍃 *(code name: Magnus)*

**Books that breeze through.** A place for readers to give and lend physical
books to each other. *Bayu* is Malay for a gentle breeze: it stops by for a
while, then moves on, just like a borrowed book.

A side project by Zarith Imran (AI major, Hanyang University ERICA).

> **Status:** building **v0.1**, a mobile-first PWA for a pilot with ~15 English readers in Ansan, Korea (Nov 30-Dec 13, 2026).
> Docs: [ROADMAP.md](ROADMAP.md) (pilot plan) · [docs/user-flow.md](docs/user-flow.md) (user journey + systems) · [docs/landing.md](docs/landing.md) (landing page story) · [docs/decisions/](docs/decisions/) (decision records) · [docs/brand.md](docs/brand.md) (name, palette, words) · [MARKET.md](MARKET.md) (market analysis) · [IDEAS.md](IDEAS.md) (shortlist) · [PROGRESS.md](PROGRESS.md) (running log)

## How Bayu works (v0.1)
1. **List** your books: scan the barcode, then mark each one **give** or **lend**.
2. **Browse** what other readers near you are sharing, and request a book.
3. **Meet up** at a public spot you both agree on, and both tap "handed over".
4. **Credits** keep it fair: give a book → +1 credit; take a book → −1. Borrowing
   locks 1 credit until you return the book. Everyone gets 1 starter credit after
   listing their first book. ([Full rules](docs/decisions/003-credit-system.md))

## Goal
Ship a real, deployed product that:
- solves a recurring problem people would actually rely on (daily or weekly use)
- has real engineering depth (not a CRUD tutorial)
- can earn money, even a little
- goes on the portfolio with a proper README, architecture diagram and demo

## Tech stack
| Layer | Choice | Why |
|---|---|---|
| App | **Next.js 16** (App Router, Cache Components) + **TypeScript** (strict) | One codebase for the landing page and the app; static where possible, streamed where personal |
| Styling | **Tailwind CSS 4** with Bayu tokens in `web/src/app/globals.css` | Tokens mirror [docs/brand.md](docs/brand.md) |
| Book lookup | Google Books, then Open Library (no keys needed); barcode scanning with **ZXing**; real covers from Open Library by ISBN through `next/image` | Adding a book by ISBN; covers on Browse, book pages and the shelf |
| Calendar | `.ics` files built by hand (`web/src/lib/activity/calendar.ts`, RFC 5545), opened from `/activity/calendar` with the reader's session | "Add to calendar" for an agreed meet-up and a loan's due date |
| Sharing | Web Share API with a copy-link fallback; per-book link previews from `public_copy` (shared card fields in `web/src/lib/site/share-card.ts`) | "Share this book" into WhatsApp or KakaoTalk with a proper preview |
| Photos | Three Unsplash photos through `next/image`, credited on the page and in `docs/photo-credits.md` | Landing closing, Browse empty states, 404 |
| Motion | **GSAP** (ticker, CustomEase) via `useGSAP`, **CSS 3D** books, **Lenis** for wheel smoothing | The turning shelf and the book sheet; reduced-motion safe |
| Auth + DB | **Supabase** (`@supabase/ssr`) | Magic link + Google sign-in; Postgres with Row Level Security next |
| Fonts | Newsreader + Inter Tight, self-hosted via Fontsource | No third-party font calls |
| Tests | **Vitest** + **PGlite** (Postgres in memory) | Core logic: redirect safety, the credit ledger and lending lifecycle (SQL tested in real Postgres) |
| CI | GitHub Actions (`.github/workflows/ci.yml`) | Lint, typecheck, test, build and browser tests on every PR |
| Keep-alive | GitHub Actions (`.github/workflows/keep-alive.yml`) | Searches the live shelf once a day so the free Supabase project doesn't pause; fails (and emails) if the search can't be confirmed |
| Hosting | Vercel (app) + Supabase (database) | Free tiers for the pilot |

## Run it locally
```bash
cd web
cp .env.example .env.local   # fill in your Supabase URL + publishable key
npm install
npm run dev                  # http://localhost:3000
npm run dev:fake             # http://localhost:3100 against the fake Supabase: no real email, sign in with code 123456
npm run lint && npm run typecheck && npm test   # what CI runs
npm run e2e:build && npm run e2e                # browser smoke tests (CI runs these too)
```
The landing page works without Supabase keys (it shows the sample shelf); sign-in needs them. `NEXT_PUBLIC_*` values are fixed when the app is built, so a build made without them keeps showing samples until the next build.

**Browser smoke tests** (`web/e2e/`, Playwright, Chromium): the built app against a small fake Supabase (`e2e/fake-supabase.mjs`; sign in with any email and the code `123456`). They open the landing page, sign in with a code (a wrong code, a bad email and the email limit each show their message; a signed-out visit to /me comes back to /me), open every tab signed in on a desktop and on a phone and wait for each page's data, and scan a book's barcode with Chromium's fake camera (a barcode video made by `e2e/barcode-video.mjs`). The request flow is clicked through too (`e2e/request-flow.spec.ts`: ask for a book, see it in Activity, cancel it; a refused request shows the database's reason; an owner accepts one of two readers and the other can then only be declined; and a whole lend: meet-up, handover, more time, return, rating, with the owner played through the fake's `POST /__as`); for that the fake keeps requests, meet-ups, asks and ratings as state (with the real functions' checks and messages), reset with `POST /__reset`; it runs after the other tests. They also check light/dark mode (follows the phone, the toggle, remembered) and run axe (WCAG A/AA, contrast included) on every main page in both themes. Any uncaught error, console error (including CSP violations) or crash screen fails a test. `e2e:build` starts the fake, builds into `.next-e2e` (never over your normal `.next`) and stops the fake; `e2e` serves that build. If the app starts calling something the fake doesn't know, the test log says `[fake supabase] unhandled …`: add it to the fake. First time on your computer: `npx playwright install chromium`. In CI the report and screenshots are attached to every run.

## One-time setup (Supabase + Vercel)
1. **Supabase** (free): create a project at supabase.com. In **Project Settings → API**, copy the Project URL and the **publishable** key into `web/.env.local`.
2. **Auth URLs:** in **Authentication → URL Configuration**, set *Site URL* to your production address (e.g. `https://magnus-v1.vercel.app`) and add to *Redirect URLs*: `https://<your-production-domain>/**` and `http://localhost:3000/**`.
   Production has **one address**: the proxy sends every other host (like the longer team address) to Vercel's production domain with a 307, and sign-in emails link there too (`lib/site/canonical.ts`). A session lives on one address only, so this is what keeps you signed in.
   If the Vercel–Supabase integration keeps resetting *Site URL* after each deploy, that's fine: the landing page finishes any sign-in that arrives there.
3. **Sign-in code:** readers sign in (or up) with a code from their email (`app/login`: email, then code). The code is checked from the browser with the publishable key, so Supabase's per-address limit on tries applies to each reader's own connection rather than to our server's. Supabase only lets you edit email templates once custom SMTP is on (step 4). Then, in **Authentication → Emails**, put `{{ .Token }}` in both **Magic link or OTP** and **Confirm signup**, e.g. `<p style="font-size:32px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>`, and keep `<a href="{{ .ConfirmationURL }}">sign in with this link</a>` as a backup. The link uses the implicit flow and is finished on the landing page, so it works in any browser. Codes of 6 to 10 digits are accepted. Once codes are the main way in, consider shortening **Email OTP Expiration** to 10–15 minutes (Authentication → Providers → Email).
4. **Email sender (SMTP):** Supabase's built-in email sends about 2 sign-in emails an hour and can't be edited. Connect a free sender in **Authentication → Emails → Set up SMTP**: Gmail works without a domain (`smtp.gmail.com`, port 587, a Google *app password*, about 500 emails a day), then raise **Rate Limits → emails per hour** to about 30.
5. **Google sign-in (optional):** create an OAuth client in Google Cloud, enable the Google provider in **Authentication → Providers**, then set `NEXT_PUBLIC_GOOGLE_SIGNIN=on` in Vercel and redeploy. The button stays hidden until then. Email sign-in works without it.
6. **Vercel** (free): import the GitHub repo, set **Root Directory = `web`**, and add the three variables from `.env.example` (with `NEXT_PUBLIC_SITE_URL` = your Vercel URL; on production it's only a fallback, since links and the redirect use Vercel's own `VERCEL_PROJECT_PRODUCTION_URL`, which needs "Automatically expose System Environment Variables" left on, the default). Every PR then gets a preview link.
   Note: `NEXT_PUBLIC_*` values are fixed at build time, so sign-in emails sent from a *preview* deployment link to production. Test sign-in on production (or locally).

## Public pages and SEO
`/` (landing), `/login`, `/privacy` (what Bayu keeps; keep it in step with the schema), a custom 404 and error page, `robots.txt` and `sitemap.xml` (public pages only), a generated share card (`opengraph-image.tsx`) and `public/llms.txt`. Every response carries security headers (`web/next.config.ts`), including a full Content-Security-Policy in report-only mode (check a phone's console for reports before enforcing it). `/.well-known/security.txt` and `SECURITY.md` say how to report a problem.

## Database (Supabase)
The schema lives in `supabase/migrations/` as plain SQL, applied in filename order.
- **Apply it:** open your Supabase project → **SQL Editor** → paste each migration file (oldest first) → **Run**. (Or, with the Supabase CLI linked to the project: `supabase db push`.)
- **What's in it:** profiles (WhatsApp kept in a separate owner-only table), books (by ISBN-13), copies, requests, and the **append-only credit ledger** with its lifecycle functions (`request_copy`, `respond_request`, `cancel_request`, `confirm_handover`, `confirm_return`, `report_not_returned`, `my_credits`). Rules: [ADR 003](docs/decisions/003-credit-system.md).
- **Trust (`20261101000500_trust.sql`):** handover ratings (`rate_handover`, `smooth_handovers` counts distinct readers), blocks (`block_reader`; a trigger refuses requests between blocked readers, loans still have to come back), and reports and feedback (`report_problem`, `send_feedback`, with daily limits; read them in **Table Editor → reports / feedback**).
- **Extensions (`20261101000700_extensions.sql`, table `loan_extensions`):** `ask_extension` (borrower picks a later due date) and `answer_extension` (lender says yes or no; yes moves the due date).
- **Deleting an account (`20261101000800_anonymise_reader.sql`):** `admin_anonymise_reader(id)`, run by the pilot team in the SQL Editor only. Steps: [docs/runbooks/delete-account.md](docs/runbooks/delete-account.md).
- **Activity badge (`20261101000900_waiting_count.sql`):** `my_waiting_count()`, the number of things waiting on the signed-in reader.
- **Function permissions:** Postgres lets everyone (`PUBLIC`) run a new function by default, so every migration revokes `execute` from `public, anon` and grants it to `authenticated` only.
- **Table permissions:** new Supabase projects give `anon` and `authenticated` no automatic table privileges, so `20261101001000_explicit_table_grants.sql` grants exactly what the app uses (signed-out visitors get none). A new table needs its own `grant` in its migration. The test database works the same way, and `web/src/db/grants.test.ts` runs the app's direct table calls as a signed-in reader.
- **Tests:** `npm test` runs the real SQL in an in-memory Postgres (PGlite), no setup. The concurrency tests need a real Postgres: set `TEST_DATABASE_URL` (CI does this automatically).

## Pilot stats
`docs/pilot-stats.sql` has read-only queries (paste into the Supabase SQL Editor): readers, listings, requests, handovers, week by week, how requests end, a credits sanity check, and overdue loans.

## Development workflow (Claude Code)
This repo is set up so Claude Code can do most of the build work with guardrails.

| What | Where | How to use |
|---|---|---|
| Project rules | `CLAUDE.md` | Read automatically every session |
| GSAP skills (animation rules, MIT) | `.claude/skills/gsap-*` | Loaded automatically when building animations |
| Steve (reviewer subagent) | `.claude/agents/steve.md` | "ask Steve to review my changes" (read-only) |
| End-of-session routine | `.claude/commands/wrap-up.md` | `/wrap-up [notes]`: test, lint, review, update docs, commit (never pushes) |
| Secrets guard | `.claude/hooks/protect-secrets.js` | Automatic: blocks touching `.env*` (except `.env.example`) |
| Lint on edit | `.claude/hooks/lint-on-edit.js` | Automatic: ESLint/Ruff after every edit, once installed |
| Permissions | `.claude/settings.json` | Claude must ask before `git push`, `rm`, deploys, DB push/reset |

Hooks need **Node.js** on your PATH. Personal overrides go in `.claude/settings.local.json` (git-ignored).

Typical loop: start a feature in plan mode (Shift+Tab), approve the plan, let Claude build, then run `/wrap-up`.

## Sections to fill in as we build
- Architecture diagram
- Screenshots and demo
- How it makes money
- Future improvements
