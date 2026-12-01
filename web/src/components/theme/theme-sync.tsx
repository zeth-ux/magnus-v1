"use client";

import { useEffect } from "react";
import { applyTheme, resolveTheme, storedTheme, syncThemeColor, THEME_KEY } from "@/lib/theme";

/**
 * Keeps the theme right for the whole visit. Lives in the root layout, which
 * never remounts, so it works on every page (even ones without the toggle):
 * - Next swaps the <head> on every navigation, bringing fresh theme-color metas
 *   with their original media queries: point them at the shown theme again.
 * - No choice made yet: follow the phone when it switches (at sunset, say).
 * - The choice changed in another tab: follow it here too.
 */
export function ThemeSync() {
  useEffect(() => {
    syncThemeColor();
    const head = new MutationObserver(() => syncThemeColor());
    head.observe(document.head, { childList: true, subtree: true });

    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onSystem = () => {
      if (!storedTheme()) applyTheme(resolveTheme(null, media?.matches ?? false));
    };
    media?.addEventListener?.("change", onSystem);

    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY) applyTheme(resolveTheme(e.newValue, media?.matches ?? false));
    };
    window.addEventListener("storage", onStorage);

    return () => {
      head.disconnect();
      media?.removeEventListener?.("change", onSystem);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return null;
}
