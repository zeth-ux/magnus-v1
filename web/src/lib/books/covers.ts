import { isValidIsbn13 } from "./isbn";
import { safeCoverUrl } from "./cover-url";

/**
 * Where a real book cover can come from, best first:
 * 1. an Open Library cover id stored when the book was added (/b/id/…, asked
 *    for large): Open Library doesn't rate-limit those;
 * 2. Open Library's large cover by ISBN (`?default=false` makes a missing cover
 *    a 404 instead of a blank image, so we can fall through). Rate-limited by
 *    Open Library (about 100 per 5 minutes per IP), so it isn't first when 1 exists;
 * 3. the stored Google Books thumbnail, asked for at a larger zoom.
 * Images are loaded through our own image optimiser (next/image), so a
 * reader's browser never talks to Open Library or Google, and every URL here
 * must match images.remotePatterns in next.config.ts.
 * If none loads, the screen-printed cover stays (components/turning-shelf/real-cover.tsx).
 */
export function coverCandidates(isbn: string | null | undefined, stored: string | null | undefined): string[] {
  const out: string[] = [];
  const safe = safeCoverUrl(stored);
  const olId = safe ? openLibraryId(safe) : null;
  if (olId) out.push(olId);
  if (isbn && isValidIsbn13(isbn)) out.push(`https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`);
  if (safe && !olId) out.push(sharper(safe));
  return [...new Set(out)];
}

/** An Open Library cover-id address, as the large size and without any query; null for anything else. */
function openLibraryId(url: string): string | null {
  const u = new URL(url);
  const m = u.hostname === "covers.openlibrary.org" ? u.pathname.match(/^\/b\/id\/(\d{1,12})-[SML]\.jpg$/) : null;
  return m ? `https://covers.openlibrary.org/b/id/${m[1]}-L.jpg` : null;
}

/** Google Books thumbnails come at zoom=1 (about 128 px wide); zoom=2 is still a thumbnail but sharp enough for a card. */
function sharper(url: string): string {
  const u = new URL(url);
  if ((u.hostname === "books.google.com" || u.hostname === "books.googleusercontent.com") && u.searchParams.get("zoom") === "1") {
    u.searchParams.set("zoom", "2");
  }
  // "edge=curl" draws a fake page curl on the cover; we want the plain cover.
  u.searchParams.delete("edge");
  return u.toString();
}
