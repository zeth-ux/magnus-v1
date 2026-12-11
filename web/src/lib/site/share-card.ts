import { alt, size } from "@/app/opengraph-image";

/**
 * What every link preview shares. A page that sets its own `openGraph` replaces
 * the layout's whole object (Next merges metadata one level deep), so pages
 * spread these in rather than repeat them, and keep the picture.
 */
export const SHARE_CARD = { type: "website", siteName: "Bayu", locale: "en_GB" } as const;

/**
 * The site's share picture (app/opengraph-image.tsx). Without its build hash in
 * the address: the same picture, just without cache-busting when it changes.
 */
export const SHARE_IMAGE = { url: "/opengraph-image", width: size.width, height: size.height, alt, type: "image/png" };
