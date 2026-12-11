"use client";

import { useState } from "react";

/**
 * "Share this book": the phone's share sheet (WhatsApp, KakaoTalk…) where there
 * is one, otherwise the link is copied. Shares only what the open shelf shows
 * anyone (title, give or lend, the public area), never who owns it. The link is this
 * page's own address without its query, so it opens the open-shelf view.
 */
export function ShareBook({ title, mode, area }: { title: string; mode: "give" | "lend"; area: string }) {
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);

  async function share() {
    // Cleared first, so the same message is announced again on a second tap.
    setSaid("");
    setBusy(true);
    try {
      setSaid(await shareOrCopy());
    } finally {
      setBusy(false);
    }
  }

  /** What to say afterwards ("" if the share sheet took it, or was closed). */
  async function shareOrCopy(): Promise<string> {
    const url = `${window.location.origin}${window.location.pathname}`;
    const text = `${title}: ${mode === "give" ? "a reader is giving it away" : "a reader is lending it"}, in ${area}. On Bayu, readers in Ansan give and lend English books.`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `${title} · Bayu`, text, url });
        return "";
      } catch (e) {
        // Closing the share sheet isn't an error; anything else falls back to copying.
        if (e instanceof DOMException && e.name === "AbortError") return "";
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      return "Link copied. Paste it in a chat.";
    } catch {
      // No clipboard either (an in-app browser, an old one, or permission refused): the link to copy by hand.
      return `Copy this link: ${url}`;
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {/* Not disabled while busy (that would drop focus); a second tap is just ignored. */}
      <button type="button" onClick={() => !busy && share()} aria-busy={busy} className="btn-quiet">
        Share this book
      </button>
      <p role="status" className="text-[15px] break-all text-ink/80">
        {said}
      </p>
    </div>
  );
}
