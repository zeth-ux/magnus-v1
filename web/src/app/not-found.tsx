import type { Metadata } from "next";
import Link from "next/link";
import { BayuMark } from "@/components/bayu-mark";
import { MoodPhoto } from "@/components/app/mood-photo";
import { PHOTOS } from "@/content/photos";

export const metadata: Metadata = { title: "Page not found" };

/** Shown for any address that doesn't exist. A photo of a secondhand book aisle sits beside the words (under them on phones). */
export default function NotFound() {
  return (
    <main className="grid min-h-svh items-center gap-12 bg-paper px-6 py-16 text-ink sm:px-16 lg:grid-cols-2">
      <div className="flex flex-col items-start gap-6">
        <BayuMark className="h-12 w-12" />
        <p className="text-[15px] font-semibold tracking-[0.12em] text-cobalt uppercase">404</p>
        <h1 className="page-title">This page blew away.</h1>
        <p className="max-w-[30rem] text-[17px] leading-relaxed text-ink/80">
          The link may be old, or the book may have found a new home. Try the shelf instead.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/browse" className="btn-primary">
            Browse the shelf
          </Link>
          <Link href="/" className="btn-quiet">
            Home
          </Link>
        </div>
      </div>
      <MoodPhoto photo={PHOTOS.bookAisle} sizes="(max-width: 1023px) 92vw, 45vw" aspect="aspect-[4/3]" className="max-w-[560px]" />
    </main>
  );
}
