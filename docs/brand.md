# Brand: Bayu

*Locked 2026-10-30. Code name for the repo: **Magnus**.*

## Name
**Bayu** (Malay: *a gentle breeze*), pronounced **BAH-yoo** (바유).

> A breeze stops by for a while, then moves on. So do books on Bayu.

**Tagline options** (pick one at launch):
- *Books that breeze through.*
- *Let a book drift your way.*

**Before launch:** check that the domain and handles are free (e.g. `bayu.app`,
`getbayu`, `bayubooks`, `@bayu.books`). "Bayu" is a common given name,
so the exact handle is probably taken.

## Feature words (traditional Malay)
The app name stays light. The features carry the Malay character, and users
learn the words as they go.

| Feature | Word | Meaning | In the UI |
|---|---|---|---|
| Pass-it-on note | **Warkah** | Old Malay word for a letter | "Leave a warkah for the next reader" |
| A book's journey | **Rantau** | From *merantau*, to journey away from home | "This book's rantau: Ansan → Seoul → KL" |
| Top contributor badge | **Penglipur** | From *penglipur lara*, traditional storytellers who soothed sorrow | Badge for passing on 10+ books |
| Credits | **credits** | Plain English, kept simple on purpose | "You have 2 credits" |

Warkah, Rantau and Penglipur are **v0.2+ features**. The pilot uses credits only.

## Vibe: printed paper and a turning shelf
*Updated 2026-11-02. Replaces the night shelf (malam ground) and the bone
palette, which Zarith found boring. Direction from `Design.md`, a reference
page of a shelf whose chosen item turns out to face you.*

Everything is **printed paper**: a warm paper sheet with fine grain, ink type,
small boxed labels like a library catalogue card, and **one cobalt accent**.
The colour lives in the **books**: covers and spines are screen-printed in a
few inks (ink, cobalt, vermilion, mustard) on cream or kraft card.

- **The memorable thing:** the shelf. Spines stand side by side and the chosen
  book turns in 3D to show its cover. Everything around it stays quiet.
- **Motion answers people:** text rises through masks when it changes, a sheet
  of paper grows out of a cover when you open it. No fades for their own sake,
  no decoration that moves by itself.
- **Labels carry facts** (give or lend, how long, area, condition, a step's state),
  never decoration, and never an eyebrow above every heading.

**Contrast and depth** (*added 2026-11-05*: Zarith found the all-paper pages
"plain" and "cheap", with no contrast or depth). Same palette, used louder:
- **Soft, loud, soft, loud as you scroll.** Landing: the shelf under a warm lamp
  standing on a kraft plank (soft) → "How a book moves" on a full cobalt band
  (loud) → safety and questions as printed panels on paper (soft) → the footer
  in ink with a giant mustard Bayu wordmark cut off at the edge (loud).
- **Depth is a print offset, not a blur.** Raised things get a hard ink shadow,
  like a block printed slightly off register: `--shadow-print` (4px) on cards,
  `--shadow-print-lg` (7px) on landing panels (`.panel`), 3px on buttons that
  presses flat when tapped. A card inside a card stays flat, so depth reads as
  one layer. No soft grey shadows.
- **The app has an ink frame:** an ink bar on top with a mustard block for the
  page you're on, an ink tab bar on phones, and an ink footer that always
  reaches the bottom of the screen.
- **Sign-in pages** stand the books on a cobalt half (a cobalt band on phones)
  beside the form in a printed panel.
- **Loud moments are rare and mean something:** the credits card on Me is cobalt
  with mustard numbers; on ink, buttons are paper with a mustard offset (`.btn-light`).

**Light and dark mode** (*added 2026-12-01*: Zarith asked for a toggle). Dark
mode is the same printed paper at night, not a different brand:
- A sun/moon button in the app bar and the landing header. The first visit
  follows the phone's setting; the choice is remembered in the browser. The page
  picks its theme before it paints, so it never flashes.
- **Roles flip, fixed colours don't.** Paper `#15171f`, sheet `#1d2029`, ink
  (text) `#ece6d6`, muted `#a39e92`, cobalt as text `#9aaeff`, vermilion as text
  `#ff9478`, kraft `#2b2720`. Fixed in both: `night` (the app bar, tab bar and
  footers, plus dark text on mustard), `cobalt-fill` / `vermilion-fill` (solid
  blocks with white text: buttons, the cobalt band, the badge), cream, mustard,
  and every book cover's print inks.
- At night the print offset under cards and buttons is cream (light ink printed
  on dark paper), the grain lightens instead of darkening, the shelf's lamp and
  plank go dark wood, and a faint cream rule marks where the dark frame meets the
  dark page.
- Checked: ink on paper 14.4, muted 6.7, cobalt text 8.4, vermilion text 8.3,
  white on cobalt-fill 7.2, cream (90%) on cobalt-fill 5.1. axe runs WCAG A/AA on
  every main page in both themes in CI.
- New dark surfaces still opt into `.on-dark` (mustard focus ring). Use
  `bg-night`, not `bg-ink`, for anything that must stay dark; `bg-cobalt-fill`,
  not `bg-cobalt`, under white text.

**Colour tokens** (`web/src/app/globals.css`)
| Token | Use | Hex |
|---|---|---|
| `paper` | The page | `#EDEBE6` |
| `sheet` | Raised paper: cards, dialogs, fields | `#F4F2ED` |
| `ink` | Text, rules, labels | `#141414` |
| `muted` | Secondary text | `#66635C` |
| `cobalt` | The one accent: primary buttons, active tab, links that act, the mark | `#1F3FB0` |
| `cobalt-deep` | Hover and pressed | `#18328C` |
| `vermilion` | Errors, stamps (text-safe) | `#B7351B` |

**Print inks** (book covers and spines; mustard and kraft also fill the loud blocks above, never as small text on paper): `print-vermilion`
`#D9472B` (covers use `#C23A1E` where text sits on it), `mustard` `#E2B23A`,
`cream` `#F1E9D6`, `kraft` `#D9CDB4`, plus ink and cobalt.

**Contrast** (WCAG AA ≥ 4.5 for text): ink on paper 15.5 · muted on paper 5.0
(about 4.8 under the paper grain) · muted on sheet 5.3 · cobalt on paper 7.4 · white on cobalt 8.8 · vermilion on
paper 4.9 · ink on kraft 11.7 · ink on mustard 9.4 · cream on ink 15.2 · cream
on cobalt 7.3 · paper-white `#FFF6E8` on `#C23A1E` 5.0 (vermilion books use it instead of
cream, which was 4.4) ·
vermilion on sheet 5.3 · white on vermilion 5.9 · `cream-muted` `#A8A49A` on ink 7.4 ·
mustard on cobalt 4.45 (large numbers and decoration only, never small text).

**Type**
- **Newsreader** (variable, optical sizes): book titles, headings, reading text.
- **Inter Tight**: the interface: labels, buttons, form text.
- Labels (`.lbl`): Inter Tight 600, 11px, tracked .09em, uppercase; boxed with a
  1px ink rule (`.box`). Only for short facts.

**Shapes:** 2px corners everywhere (printed blocks, not pills). One primary
button per view (`.btn-primary`, cobalt); everything else `.btn-quiet` (1px ink rule).

**Malay motifs (linework only)**
- **Awan larat** ("drifting clouds"): the flowing spiral motif from Malay
  woodcarving and songket. Used as the wind lines.
- **Ukiran tebuk tembus**: the pierced carved panels of a Malay house that let
  the breeze through. The landing's signature moment.
- **The arch** (from the carved panel's top): retired from buttons in the
  paper redesign; may return as a cover motif.
- **Pucuk rebung** (bamboo shoot): the gold-on-oxblood triangle band from
  songket borders. Used as a band on the closing section.
- No Quranic verses or religious calligraphy as decoration. No invented Jawi;
  any Jawi is checked by a native reader first.

**Details**
- **Logo idea:** a book with a few pages lifted by the wind.
- **Library-card touches:** due dates look like a library **due-date stamp**,
  and credits and history look like a stamped **library card**.
- **Type:** see above.
- **Dark mode:** not now. If it comes back: ink ground, cream text, cobalt lifted to a lighter tint.

## Voice
English first, with friendly Malaysian touches, like a group chat of friends:
- "Book dah sampai! 📚" (the book has arrived)
- "Jom swap?" (let's swap?)
- "Tak apa, take your time." (on extension requests)

Keep Malay phrases short and obvious from context, because non-Malaysian readers
will join later.
