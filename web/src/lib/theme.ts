/**
 * Light and dark mode. The reader's choice is kept in this browser
 * (localStorage); with no choice, Bayu follows the phone's own setting.
 * The page reads it before it paints (THEME_SCRIPT, in <head>), so it never
 * flashes the wrong colours.
 */
export type Theme = "light" | "dark";

export const THEME_KEY = "bayu-theme";

/**
 * Browser bar colours for a paper page, per colour scheme (see syncThemeColor).
 * These hex values mirror globals.css (paper / night in each theme): change both together.
 */
export const PAPER_THEME_COLOR = [
  { media: "(prefers-color-scheme: light)", color: "#edebe6" },
  { media: "(prefers-color-scheme: dark)", color: "#15171f" },
];
/** For pages with the dark app frame on top. */
export const FRAME_THEME_COLOR = [
  { media: "(prefers-color-scheme: light)", color: "#141414" },
  { media: "(prefers-color-scheme: dark)", color: "#0c0d12" },
];
/** Fired on <html> when the theme changes, so other parts can follow. */
export const THEME_EVENT = "bayu-theme";

/** The theme to show: the stored choice if there is a valid one, else the phone's setting. */
export function resolveTheme(stored: string | null | undefined, prefersDark: boolean): Theme {
  if (stored === "light" || stored === "dark") return stored;
  return prefersDark ? "dark" : "light";
}

/**
 * Runs before the page paints. Kept tiny and dependency-free; mirrors
 * resolveTheme and syncThemeColor (tested in theme.test.ts). Storage can throw
 * (private mode, blocked cookies): then it just follows the phone. The
 * theme-color metas come earlier in <head>, so it can point the browser bar
 * at the right colour before paint too.
 */
export const THEME_SCRIPT = `(function(){var s=null;try{s=localStorage.getItem("${THEME_KEY}")}catch(e){}var d=s==="light"||s==="dark"?s:(window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.setAttribute("data-theme",d);var m=document.querySelectorAll?document.querySelectorAll('meta[name="theme-color"]'):[];for(var i=0;i<m.length;i++){var o=m[i].getAttribute("data-media")||m[i].getAttribute("media");if(!o)continue;m[i].setAttribute("data-media",o);m[i].setAttribute("media",(o.indexOf("dark")>-1)===(d==="dark")?"all":"not all")}})()`;

/**
 * Point the browser's theme-color metas at the shown theme. Next writes one
 * meta per colour scheme (with a media query); when the reader's choice
 * differs from the phone's setting, the media queries would pick the wrong
 * one, so switch them on and off directly.
 */
export function syncThemeColor(theme: Theme = currentTheme()) {
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const original = meta.dataset.media ?? meta.media;
    if (!original) continue;
    if (meta.dataset.media !== original) meta.dataset.media = original;
    const forDark = original.includes("dark");
    const want = forDark === (theme === "dark") ? "all" : "not all";
    // Only write when it changes: ThemeSync's observer watches <head>, and an
    // unchanged write would wake it again.
    if (meta.media !== want) meta.media = want;
  }
}

/** The theme on <html> right now. */
export function currentTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

/** Show a theme everywhere: <html>, the browser bar, and anything listening (the toggle). */
export function applyTheme(theme: Theme) {
  const html = document.documentElement;
  html.setAttribute("data-theme", theme);
  syncThemeColor(theme);
  html.dispatchEvent(new Event(THEME_EVENT));
}

/** The reader's saved choice, or null (none yet, or storage blocked). */
export function storedTheme(): Theme | null {
  try {
    const s = localStorage.getItem(THEME_KEY);
    return s === "light" || s === "dark" ? s : null;
  } catch {
    return null;
  }
}
