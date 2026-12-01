import { describe, expect, it } from "vitest";
import { hasRemoteMatch } from "next/dist/shared/lib/match-remote-pattern";
import { coverCandidates } from "./covers";
import { COVER_REMOTE_PATTERNS } from "./cover-url";
import nextConfig from "../../../next.config";

describe("coverCandidates", () => {
  it("tries Open Library by ISBN first, then the stored cover (sharper, no page curl)", () => {
    expect(
      coverCandidates("9780571364879", "http://books.google.com/books/content?id=abc&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api"),
    ).toEqual([
      "https://covers.openlibrary.org/b/isbn/9780571364879-L.jpg?default=false",
      "https://books.google.com/books/content?id=abc&printsec=frontcover&img=1&zoom=2&source=gbs_api",
    ]);
  });

  it("skips anything it can't trust: bad ISBNs, other hosts, plain http that isn't a known host", () => {
    expect(coverCandidates("12345", null)).toEqual([]);
    expect(coverCandidates("9780000000001", null)).toEqual([]); // wrong check digit
    expect(coverCandidates(null, "https://evil.example/cover.jpg")).toEqual([]);
    expect(coverCandidates(undefined, "javascript:alert(1)")).toEqual([]);
  });

  it("doesn't list the same address twice", () => {
    const ol = "https://covers.openlibrary.org/b/isbn/9780571364879-L.jpg?default=false";
    expect(coverCandidates("9780571364879", ol)).toEqual([ol]);
  });

  it("puts a stored Open Library cover id first, as the large size (it isn't rate-limited)", () => {
    expect(coverCandidates("9780571364879", "https://covers.openlibrary.org/b/id/12345-M.jpg")).toEqual([
      "https://covers.openlibrary.org/b/id/12345-L.jpg",
      "https://covers.openlibrary.org/b/isbn/9780571364879-L.jpg?default=false",
    ]);
  });

  it("every address it can produce is allowed by next.config's images.remotePatterns (and others aren't)", () => {
    // The real config (not just the list it's built from), so dropping it from next.config.ts fails here.
    const patterns = nextConfig.images?.remotePatterns ?? [];
    expect(patterns.length).toBeGreaterThanOrEqual(COVER_REMOTE_PATTERNS.length);
    const produced = [
      ...coverCandidates("9780571364879", "https://covers.openlibrary.org/b/id/12345-M.jpg"),
      ...coverCandidates("9780571364879", "http://books.google.com/books/content?id=abc&printsec=frontcover&img=1&zoom=1&edge=curl"),
      ...coverCandidates(null, "https://books.googleusercontent.com/books/content?id=abc&img=1&zoom=1"),
    ];
    expect(produced.length).toBeGreaterThanOrEqual(4);
    for (const url of produced) expect(hasRemoteMatch([], patterns, new URL(url)), url).toBe(true);
    // Narrow on purpose: other paths and extra queries are refused.
    for (const url of [
      "https://covers.openlibrary.org/b/isbn/9780571364879-L.jpg?default=false&x=1",
      "https://covers.openlibrary.org/b/isbn/9780571364879-L.jpg",
      "https://covers.openlibrary.org/b/id/1-L.jpg?x=1",
      "https://covers.openlibrary.org/a/olid/OL1A-L.jpg",
      "https://books.google.com/books?id=x",
      "https://books.google.com/books/url?q=https://evil.example",
    ]) {
      expect(hasRemoteMatch([], patterns, new URL(url)), url).toBe(false);
    }
  });
});
