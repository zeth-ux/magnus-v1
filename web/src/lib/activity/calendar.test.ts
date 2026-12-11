import { describe, expect, it } from "vitest";
import { buildIcs, escapeText, foldLine } from "./calendar";

const now = new Date("2026-12-12T01:02:03.456Z");

describe("calendar files", () => {
  it("a meet-up: an hour long, at the place, with a reminder an hour before", () => {
    const ics = buildIcs(
      { kind: "meetup", uid: "r1-meetup@bayu", sequence: 1797000000, title: "Bayu: Pachinko with Sofea", place: "Ansan station, exit 3", at: "2026-12-13T05:00:00.000Z", description: "Handover of Pachinko." },
      now,
    );
    expect(ics.split("\r\n")).toEqual([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Bayu//Bayu books//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      "UID:r1-meetup@bayu",
      "SEQUENCE:1797000000",
      "DTSTAMP:20261212T010203Z",
      "DTSTART:20261213T050000Z",
      "DTEND:20261213T060000Z",
      "LOCATION:Ansan station\\, exit 3",
      "SUMMARY:Bayu: Pachinko with Sofea",
      "DESCRIPTION:Handover of Pachinko.",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:Bayu meet-up in 1 hour",
      "TRIGGER:-PT1H",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ]);
  });

  it("a due date: a whole day (ending the next day), free time, a reminder at 9 am the day before", () => {
    const ics = buildIcs({ kind: "due", uid: "r1-due@bayu", sequence: 20818, title: "Return Pachinko to Sofea", date: "2026-12-31", description: "Due today." }, now);
    expect(ics).toContain("\r\nDTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\nTRANSP:TRANSPARENT\r\n");
    expect(ics).toContain("\r\nTRIGGER:-PT15H\r\n");
    expect(ics).not.toContain("LOCATION");
  });

  it("escapes text so a place or name can't break the file", () => {
    expect(escapeText("a\\b;c,d\ne\r\nf")).toBe("a\\\\b\\;c\\,d\\ne\\nf");
    // A lone CR is a line break to many parsers; other control characters aren't allowed at all.
    expect(escapeText("Gojan station\rURL:https://evil.example")).toBe("Gojan station\\nURL:https://evil.example");
    expect(escapeText("a\u0000b\u0007c\td\u007Fe")).toBe("abc de");
    const ics = buildIcs({ kind: "meetup", uid: "u", sequence: 0, title: "t", place: "Café; 2F,\nBEGIN:VEVENT", at: "2026-12-13T05:00:00Z", description: "d" }, now);
    // One event only: the injected line stays inside the LOCATION text.
    expect(ics.match(/\r\nBEGIN:VEVENT\r\n/g)).toHaveLength(1);
    expect(ics).toContain("LOCATION:Café\\; 2F\\,\\nBEGIN:VEVENT");
    const cr = buildIcs({ kind: "meetup", uid: "u", sequence: 0, title: "t\rX-INJECTED:1", place: "p\rBEGIN:VEVENT", at: "2026-12-13T05:00:00Z", description: "d" }, now);
    // No CR except in CRLF line ends.
    expect(cr.replace(/\r\n/g, "")).not.toContain("\r");
    expect(cr.match(/\r\nBEGIN:VEVENT\r\n/g)).toHaveLength(1);
  });

  it("folds long lines at 75 octets without splitting a character", () => {
    const line = `DESCRIPTION:${"가".repeat(40)}`; // 12 + 120 bytes
    const folded = foldLine(line);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    const bytes = (s: string) => new TextEncoder().encode(s).length;
    expect(bytes(parts[0])).toBeLessThanOrEqual(75);
    for (const part of parts.slice(1)) {
      expect(part.startsWith(" ")).toBe(true);
      expect(bytes(part)).toBeLessThanOrEqual(75);
    }
    // Unfolding gives back the original.
    expect(folded.replace(/\r\n /g, "")).toBe(line);
    expect(foldLine("SHORT:line")).toBe("SHORT:line");
    // At the edge: exactly 75 octets stays one line; 76 folds, the next line holding a space and the rest.
    expect(foldLine("X".repeat(75))).toBe("X".repeat(75));
    expect(foldLine("X".repeat(76))).toBe(`${"X".repeat(75)}\r\n X`);
    expect(foldLine("X".repeat(75 + 74 + 1)).split("\r\n").map((p) => p.length)).toEqual([75, 75, 2]);
  });
});
