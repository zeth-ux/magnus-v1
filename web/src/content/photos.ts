/**
 * Mood photos: real photos of books, from Unsplash only for now (free licence,
 * commercial use allowed, credit given anyway; the credit line says "Unsplash"). Only books, shelves and tables, never
 * people. Every photo here is also listed in docs/photo-credits.md.
 *
 * They load through our own image optimiser like the covers, so readers'
 * browsers never contact Unsplash. The optimiser may only fetch the exact
 * addresses below (PHOTO_REMOTE_PATTERNS, used by next.config.ts): one path
 * per photo and one fixed query that asks Unsplash for a 1600 px JPEG, so the
 * optimiser never pulls a full-size original.
 */

/** The fixed query for every photo: a 1600 px wide JPEG at quality 80. */
export const PHOTO_QUERY = "?w=1600&q=80&fm=jpg";

export type Photo = {
  /** Unsplash's image id, the path on images.unsplash.com. */
  imageId: string;
  /** The photographer, as Unsplash credits them. */
  by: string;
  /** The photo's page on Unsplash (the credit links here). */
  page: string;
  /** Where to keep the subject when the photo is cropped (CSS object-position). */
  focus: string;
};

export const PHOTOS = {
  /** A market stall of used paperbacks, shelves full to the top. Closing of the landing. */
  usedBooks: {
    imageId: "photo-1552767057-7574a2aa6dc7",
    by: "Waldemar Brandt",
    page: "https://unsplash.com/photos/book-lot-NJgb9F2L0ik",
    focus: "50% 45%",
  },
  /** An open book, its pages lifting, a cup behind it. Empty shelf and no-match on Browse. */
  openBook: {
    imageId: "photo-1592819695396-064b9572a660",
    by: "Yannick Pulver",
    page: "https://unsplash.com/photos/open-book-on-brown-wooden-table-hopX_jpVtRM",
    focus: "45% 60%",
  },
  /** A dim aisle in a secondhand book barn. The 404 page. */
  bookAisle: {
    imageId: "photo-1623771702528-560e89b7b556",
    by: "Dan Wayman",
    page: "https://unsplash.com/photos/books-on-brown-wooden-shelf-UVXPoRuChqc",
    focus: "60% 50%",
  },
} as const satisfies Record<string, Photo>;

/** The address the optimiser fetches for a photo. */
export function photoSrc(photo: Photo): string {
  return `https://images.unsplash.com/${photo.imageId}${PHOTO_QUERY}`;
}

/** next.config.ts images.remotePatterns: exactly these photos, with exactly the fixed query. */
export const PHOTO_REMOTE_PATTERNS = Object.values(PHOTOS).map((p) => ({
  protocol: "https" as const,
  hostname: "images.unsplash.com",
  pathname: `/${p.imageId}`,
  search: PHOTO_QUERY,
}));
