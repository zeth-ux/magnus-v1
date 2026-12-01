"use client";

import Image from "next/image";
import { useState } from "react";
import { photoSrc, type Photo } from "@/content/photos";

/**
 * A real photo printed onto the page: an ink-ruled plate with the print
 * offset shadow, and the photographer's credit under it.
 *
 * Decorative (alt=""): the words beside it carry the meaning, and a screen
 * reader gains nothing from "books on a shelf". The credit stays readable.
 *
 * If the photo can't load (Unsplash down, the photographer removed it), the
 * whole plate disappears instead of showing an empty frame or a broken image.
 * At night the photo is dimmed a little so it doesn't glare on the dark page.
 */
export function MoodPhoto({
  photo,
  sizes,
  aspect = "aspect-[3/2]",
  className = "",
  creditClassName = "text-muted",
  frameClassName = "border-ink shadow-[var(--shadow-print)]",
}: {
  photo: Photo;
  /** next/image sizes: how wide the plate is drawn, so the optimiser sends the right width. */
  sizes: string;
  /** A Tailwind aspect-ratio class for the plate. */
  aspect?: string;
  className?: string;
  /** Colour of the credit line (it sits on paper by default; pass cream on dark grounds). */
  creditClassName?: string;
  /** Border and offset shadow of the plate (ink on paper by default). */
  frameClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <figure className={`mood-photo flex flex-col gap-2 ${className}`}>
      <div className={`relative overflow-hidden border bg-kraft ${frameClassName} ${aspect}`}>
        <Image
          src={photoSrc(photo)}
          alt=""
          fill
          sizes={sizes}
          style={{ objectPosition: photo.focus }}
          className="object-cover dark:brightness-[0.85]"
          onLoad={(e) => {
            // next/image reports a load with naturalWidth 0 when the image failed before React attached.
            if (e.currentTarget.naturalWidth === 0) setFailed(true);
          }}
          onError={() => setFailed(true)}
        />
      </div>
      <figcaption className={`text-[12px] leading-snug ${creditClassName}`}>
        Photo:{" "}
        <a href={photo.page} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
          {photo.by}, Unsplash
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </figcaption>
    </figure>
  );
}
