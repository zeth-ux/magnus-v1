import { describe, expect, it } from "vitest";
import { AREAS, normalizePhone, parseCopy, parseProfile, publicArea } from "./validate";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  Object.entries(o).forEach(([k, v]) => f.set(k, v));
  return f;
};

describe("profile validation", () => {
  it("accepts a name, an area and an optional international WhatsApp number", () => {
    expect(parseProfile(form({ displayName: "  Aina  ", area: "Sa-dong (ERICA)", whatsapp: "+60 12-345 6789" }))).toEqual({
      ok: true,
      value: { displayName: "Aina", area: "Sa-dong (ERICA)", whatsapp: "+60123456789" },
    });
    expect(parseProfile(form({ displayName: "Hafiz", area: "Gojan-dong", whatsapp: "" }))).toMatchObject({
      ok: true,
      value: { whatsapp: null },
    });
  });

  it("rejects an empty name, an unknown area and a local-format number", () => {
    const r = parseProfile(form({ displayName: " ", area: "Seoul", whatsapp: "010-1234-5678" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["area", "displayName", "whatsapp"]);
  });

  it("normalises phone numbers", () => {
    expect(normalizePhone("+82 10 1234 5678")).toBe("+821012345678");
    expect(normalizePhone("+0 123")).toBeNull();
  });
});

describe("copy validation", () => {
  const base = { isbn: "978-0-571-36487-9", title: "Klara and the Sun", authors: "Kazuo Ishiguro", condition: "good" };

  it("accepts a give and a lend with a maximum period", () => {
    expect(parseCopy(form({ ...base, mode: "give", lendMax: "4_weeks" }))).toMatchObject({
      ok: true,
      value: { isbn: "9780571364879", mode: "give", lendMax: null, authors: ["Kazuo Ishiguro"], note: null },
    });
    expect(parseCopy(form({ ...base, mode: "lend", lendMax: "2_months", note: "Coffee ring on p. 12" }))).toMatchObject({
      ok: true,
      value: { mode: "lend", lendMax: "2_months", note: "Coffee ring on p. 12" },
    });
  });

  it("needs a lend period for a lend, a valid ISBN and a short note", () => {
    const r = parseCopy(form({ ...base, isbn: "123", mode: "lend", lendMax: "forever", note: "x".repeat(281) }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["isbn", "lendMax", "note"]);
  });

  it("never takes a cover or year from the client", () => {
    const r = parseCopy(form({ ...base, mode: "give", coverUrl: "https://attacker.example/x.gif", year: "1999" }));
    expect(r.ok && Object.keys(r.value)).not.toContain("coverUrl");
    expect(r.ok && Object.keys(r.value)).not.toContain("year");
  });

  it("doesn't accept object prototype keys as a lend period or condition", () => {
    const r = parseCopy(form({ ...base, mode: "lend", lendMax: "constructor", condition: "__proto__" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["condition", "lendMax"]);
  });

  it("keeps line breaks in the note", () => {
    const r = parseCopy(form({ ...base, mode: "give", note: "  Loved it.\r\nPass it on!  " }));
    expect(r).toMatchObject({ ok: true, value: { note: "Loved it.\nPass it on!" } });
  });
});

describe("publicArea (what may leave the app)", () => {
  it("keeps a known area and turns anything else into Ansan, like public_area() in the database", () => {
    for (const area of AREAS) expect(publicArea(area)).toBe(area);
    expect(publicArea("Flat 3, 12 Some-ro")).toBe("Ansan");
    expect(publicArea("")).toBe("Ansan");
    expect(publicArea(null)).toBe("Ansan");
    expect(publicArea(undefined)).toBe("Ansan");
  });

  it("knows the same areas as the database's public_area()", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync(new URL("../../../../supabase/migrations/20261119000100_public_browse.sql", import.meta.url), "utf8");
    const list = /when p_area = any \(array\[([^\]]+)\]\)/.exec(sql)?.[1] ?? "";
    expect([...list.matchAll(/'([^']+)'/g)].map((m) => m[1])).toEqual([...AREAS]);
  });
});

