import { describe, expect, it } from "vitest";
import { hasRemoteMatch } from "next/dist/shared/lib/match-remote-pattern";
import nextConfig from "../../next.config";
import { PHOTOS, PHOTO_REMOTE_PATTERNS, photoSrc } from "./photos";

/** Whether Next's image optimiser would fetch this address (the same check it runs). */
const allowed = (url: string) => hasRemoteMatch([], [...PHOTO_REMOTE_PATTERNS], new URL(url));

describe("mood photos", () => {
  it("every photo's address is allowed, with its credit filled in", () => {
    for (const photo of Object.values(PHOTOS)) {
      expect(allowed(photoSrc(photo))).toBe(true);
      expect(photo.by.length).toBeGreaterThan(0);
      expect(photo.page).toMatch(/^https:\/\/unsplash\.com\/photos\//);
    }
  });

  it("next.config.ts really allows every photo (else the optimiser answers 400 and the plates silently vanish)", () => {
    const patterns = nextConfig.images?.remotePatterns ?? [];
    for (const photo of Object.values(PHOTOS)) {
      expect(hasRemoteMatch([], patterns, new URL(photoSrc(photo))), photo.imageId).toBe(true);
    }
  });

  it("refuses any other Unsplash address, or the same photo with another query", () => {
    const one = photoSrc(PHOTOS.usedBooks);
    expect(allowed(one.replace("w=1600", "w=6000"))).toBe(false);
    expect(allowed(`${one}&x=1`)).toBe(false);
    expect(allowed(one.split("?")[0])).toBe(false);
    expect(allowed("https://images.unsplash.com/photo-1500000000000-000000000000?w=1600&q=80&fm=jpg")).toBe(false);
    expect(allowed(one.replace("images.unsplash.com", "plus.unsplash.com"))).toBe(false);
    expect(allowed(one.replace("https:", "http:"))).toBe(false);
  });
});
