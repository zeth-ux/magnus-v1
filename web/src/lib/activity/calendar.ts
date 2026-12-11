/**
 * Calendar files (.ics, RFC 5545) for an agreed meet-up and a loan's due date,
 * so they land in the reader's own calendar app (Google, Apple, Samsung…)
 * with a reminder. Built here as plain text: no library, nothing sent anywhere.
 */

export type CalendarEvent =
  | {
      kind: "meetup";
      /** Stable per request and step, so adding it again can update the same event. */
      uid: string;
      /** Grows with every change (a newer suggestion), so calendars take the new one as an update. */
      sequence: number;
      title: string;
      place: string;
      /** The meet-up time, an ISO instant. */
      at: string;
      description: string;
    }
  | {
      kind: "due";
      uid: string;
      sequence: number;
      title: string;
      /** The due date, YYYY-MM-DD (a whole day, in Korea). */
      date: string;
      description: string;
    };

/**
 * Text values escape backslash, semicolon, comma and line breaks (RFC 5545 §3.3.11),
 * and drop every other control character, which TEXT may not hold. A lone CR
 * matters: places and names reach this file from other readers, and many
 * parsers start a new line at any CR or LF, so one could add properties or events.
 */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/\t/g, " ")
    .replace(/[\u0000-\u001F\u007F]/g, "");
}

/**
 * Lines longer than 75 octets are folded: CRLF then a space (§3.1). Counted
 * in UTF-8 bytes and never splitting a character's bytes (Korean and emoji are
 * multi-byte). It may split a cluster of characters (an emoji sequence), which
 * the RFC allows: unfolding joins it back.
 */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    // The first line holds 75 octets; continuation lines start with a space, so 74 more.
    const limit = parts.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** An instant as a UTC date-time: 20261213T053000Z. */
const utcStamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
/** YYYY-MM-DD → YYYYMMDD, and the day after (an all-day event ends the next day). */
const dateStamp = (date: string) => date.replace(/-/g, "");
const nextDay = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");

/** One calendar file with one event and a reminder. `now` is when it was made (DTSTAMP). */
export function buildIcs(event: CalendarEvent, now: Date): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bayu//Bayu books//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT"];
  lines.push(`UID:${event.uid}`, `SEQUENCE:${Math.max(0, Math.floor(event.sequence))}`, `DTSTAMP:${utcStamp(now.toISOString())}`);
  if (event.kind === "meetup") {
    // An hour is plenty for a handover; the reminder comes an hour before.
    const end = new Date(Date.parse(event.at) + 3_600_000).toISOString();
    lines.push(`DTSTART:${utcStamp(event.at)}`, `DTEND:${utcStamp(end)}`, `LOCATION:${escapeText(event.place)}`);
  } else {
    lines.push(`DTSTART;VALUE=DATE:${dateStamp(event.date)}`, `DTEND;VALUE=DATE:${nextDay(event.date)}`, "TRANSP:TRANSPARENT");
  }
  lines.push(`SUMMARY:${escapeText(event.title)}`, `DESCRIPTION:${escapeText(event.description)}`);
  // Meet-up: an hour before. Due date: 9 am the day before (an all-day event starts at midnight).
  // The reminder's words show on a lock screen, so they name nobody.
  const alarm = event.kind === "meetup" ? "Bayu meet-up in 1 hour" : "A Bayu book is due tomorrow";
  lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${alarm}`, `TRIGGER:${event.kind === "meetup" ? "-PT1H" : "-PT15H"}`, "END:VALARM");
  lines.push("END:VEVENT", "END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
