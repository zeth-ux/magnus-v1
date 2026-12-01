# Photo credits

Every photo Bayu shows, apart from book covers, is listed here. The rules:

- **Unsplash only for now.** Its licence allows free commercial use without
  asking. (Pexels' licence does too, but the code only allows Unsplash and the
  credit line says "Unsplash": add a source field before using Pexels.) Never
  use Google Images results or photos from other sites.
- **Books, shelves and tables only. No people.** Nobody should find their face
  on the site without having agreed to it.
- **Credit every photo**, even though the licence doesn't require it: on the
  page (a small "Photo: name, Unsplash" line linking to the photo) and here.
- **Don't caption a photo as Ansan** (or anywhere else) unless it was taken there.
  These are mood photos, not our pilot.
- Adding one: put it in `web/src/content/photos.ts` (its image id, the
  photographer, its Unsplash page). That file also builds the image optimiser's
  allow-list, so the new photo works and nothing else on Unsplash does.
  `web/src/content/photos.test.ts` checks both. Then add a row below.

Book covers come from Open Library and Google Books and are shown because the
reader owns that copy (see `web/src/lib/books/covers.ts`); they aren't listed here.

| Where | Photo | Photographer | Licence | Checked |
|---|---|---|---|---|
| Landing, the closing ("Finished a book?") | [Book lot](https://unsplash.com/photos/book-lot-NJgb9F2L0ik), a market stall of used paperbacks | Waldemar Brandt | Unsplash License | 2026-12-01: free (not Unsplash+), no people |
| Browse, empty shelf and "nothing matches" | [Open book on brown wooden table](https://unsplash.com/photos/open-book-on-brown-wooden-table-hopX_jpVtRM), with a cup behind it | Yannick Pulver | Unsplash License | 2026-12-01: free, no people |
| 404 page | [Books on brown wooden shelf](https://unsplash.com/photos/books-on-brown-wooden-shelf-UVXPoRuChqc), an aisle in a book barn | Dan Wayman | Unsplash License | 2026-12-01: free, no people |

Why they load from Unsplash instead of `web/public/`: the build sandbox can't
download files, so they come through our image optimiser by exact address (the
same way as covers). Hosting them ourselves is a fine switch later: download
the three, put them in `web/public/photos/`, and drop them from the allow-list.

Later, better: Zarith's own photos (his shelf, Ansan meet-up spots). Those would
live in `web/public/photos/` and need no credit line.
