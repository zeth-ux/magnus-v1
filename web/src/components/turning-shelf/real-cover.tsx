"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * A real book cover laid over the screen-printed one. It stays invisible
 * until it has loaded, then fades in; if a source fails (no cover for this
 * ISBN, the host is down), it tries the next one, and when none works it
 * disappears, leaving the printed cover underneath. So a book never shows a
 * gap or a broken-image icon. PrintCover keys it by its sources, so a new
 * book starts fresh.
 *
 * Decorative, like the printed cover: alt="" (the title is always written beside it).
 */
export function RealCover({ sources, sizes, label }: { sources: string[]; sizes: string; label?: string }) {
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const src = sources[index];
  if (!src) return null;
  return (
    <>
      <Image
        key={src}
        src={src}
        alt=""
        fill
        sizes={sizes}
        className={`real-cover object-cover transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
        onLoad={(e) => {
          // A "cover" under 20 px is no cover: Google's 1x1 placeholder, and also an
          // image that failed before React attached (next/image then reports a load
          // with naturalWidth 0). Keep this a size check, not "=== 1".
          const img = e.currentTarget;
          if (img.naturalWidth < 20 || img.naturalHeight < 20) {
            setIndex((i) => i + 1);
            return;
          }
          setLoaded(true);
        }}
        onError={() => {
          setLoaded(false);
          setIndex((i) => i + 1);
        }}
      />
      {/* The printed cover's Give/Lend box, kept on the real one so it still reads as a Bayu book.
          Fixed colours on purpose: the cover is a physical object and doesn't change with the theme. */}
      {loaded && label ? (
        <span className="real-cover-label lbl absolute right-[5cqw] bottom-[5cqw] z-[2] border border-[#141414] bg-[#f4f2ed] px-[2.5cqw] py-[1.2cqw] !text-[4.6cqw] text-[#141414]">
          {label}
        </span>
      ) : null}
    </>
  );
}
