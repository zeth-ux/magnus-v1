"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, currentTheme, THEME_EVENT, THEME_KEY, type Theme } from "@/lib/theme";

/**
 * The sun/moon button. Remembers the choice in this browser; until someone
 * chooses, the page follows the phone (ThemeSync keeps that going).
 *
 * The theme lives on <html data-theme> (set before paint by THEME_SCRIPT), so
 * the button reads it from there with useSyncExternalStore instead of keeping
 * its own copy. The icon is picked by CSS from that same attribute, so it's
 * right from the first paint (the server can't know the theme).
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => null);

  function toggle() {
    const next: Theme = currentTheme() === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Private mode or blocked storage: the switch still works for this visit.
    }
    applyTheme(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      // Unknown on the server (no theme there): no pressed state until the page is running.
      aria-pressed={theme === null ? undefined : theme === "dark"}
      aria-label="Dark mode"
      className={`theme-toggle inline-grid h-10 w-10 shrink-0 place-items-center rounded-full border border-current/60 ${className}`}
    >
      <svg viewBox="0 0 24 24" className="icon-sun h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
      </svg>
      <svg viewBox="0 0 24 24" className="icon-moon h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
      </svg>
    </button>
  );
}

function subscribe(onChange: () => void) {
  const html = document.documentElement;
  html.addEventListener(THEME_EVENT, onChange);
  return () => html.removeEventListener(THEME_EVENT, onChange);
}
