/** Cover images may only come from the lookup services' own image hosts. */
export const COVER_HOSTS = ["books.google.com", "books.googleusercontent.com", "covers.openlibrary.org"];

/**
 * Exactly which cover addresses our image optimiser (next/image) may fetch:
 * next.config.ts uses this list as images.remotePatterns. Kept narrow on
 * purpose: each extra path or query string is more someone could make the
 * optimiser fetch (and more of the free image allowance they could burn).
 * covers.test.ts checks every address coverCandidates() can produce is allowed.
 */
export const COVER_REMOTE_PATTERNS = [
  // Open Library by ISBN, only with ?default=false (404 instead of a blank image).
  { protocol: "https", hostname: "covers.openlibrary.org", pathname: "/b/isbn/*", search: "?default=false" },
  // Open Library by cover id (what the lookup stores), no query.
  { protocol: "https", hostname: "covers.openlibrary.org", pathname: "/b/id/*", search: "" },
  // Google Books cover thumbnails (their query names the volume).
  { protocol: "https", hostname: "books.google.com", pathname: "/books/content" },
  { protocol: "https", hostname: "books.google.com", pathname: "/books/publisher/content" },
  { protocol: "https", hostname: "books.googleusercontent.com", pathname: "/books/content" },
] as const;

export function safeCoverUrl(url: unknown): string | null {
  if (typeof url !== "string" || url.length === 0 || url.length > 500) return null;
  try {
    const u = new URL(url.replace(/^http:\/\//, "https://"));
    return u.protocol === "https:" && COVER_HOSTS.includes(u.hostname) ? u.toString() : null;
  } catch {
    return null;
  }
}
