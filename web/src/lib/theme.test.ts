import { describe, expect, it } from "vitest";
import { resolveTheme, THEME_SCRIPT } from "./theme";

describe("theme", () => {
  it("uses the reader's choice when there is one", () => {
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("light", true)).toBe("light");
  });

  it("otherwise follows the phone, and ignores anything odd in storage", () => {
    expect(resolveTheme(null, true)).toBe("dark");
    expect(resolveTheme(undefined, false)).toBe("light");
    expect(resolveTheme("purple", true)).toBe("dark");
  });

  it("the before-paint script does the same thing (and survives storage throwing)", () => {
    const run = (stored: string | null | "throw", prefersDark: boolean) => {
      const attrs: Record<string, string> = {};
      const fn = new Function("localStorage", "window", "matchMedia", "document", THEME_SCRIPT);
      const storage = { getItem: () => { if (stored === "throw") throw new Error("blocked"); return stored; } };
      const mm = () => ({ matches: prefersDark });
      fn(storage, { matchMedia: mm }, mm, { documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } });
      return attrs["data-theme"];
    };
    expect(run("dark", false)).toBe("dark");
    expect(run("light", true)).toBe("light");
    expect(run(null, true)).toBe("dark");
    expect(run("throw", false)).toBe("light");
    expect(run("throw", true)).toBe("dark");
  });

  it("the before-paint script also points the browser bar at the shown theme", () => {
    const meta = (media: string) => {
      const a: Record<string, string> = { media };
      return { getAttribute: (k: string) => a[k] ?? null, setAttribute: (k: string, v: string) => (a[k] = v), a };
    };
    const light = meta("(prefers-color-scheme: light)");
    const dark = meta("(prefers-color-scheme: dark)");
    const fn = new Function("localStorage", "window", "matchMedia", "document", THEME_SCRIPT);
    const mm = () => ({ matches: false }); // the phone says light...
    const doc = { documentElement: { setAttribute: () => {} }, querySelectorAll: () => [light, dark] };
    fn({ getItem: () => "dark" }, { matchMedia: mm }, mm, doc); // ...but the reader chose dark
    expect(dark.a.media).toBe("all");
    expect(light.a.media).toBe("not all");
    // The original queries are kept, so the next sync still knows which is which.
    expect(dark.a["data-media"]).toBe("(prefers-color-scheme: dark)");
  });
});
