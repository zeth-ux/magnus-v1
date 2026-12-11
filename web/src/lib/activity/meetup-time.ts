/**
 * Meet-up times are chosen and shown in Ansan's time (Asia/Seoul, UTC+9, no
 * daylight saving), whatever timezone the phone is set to.
 */
const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** "2026-11-07T15:00" (a datetime-local value, read as Seoul time) → an ISO instant, or null. */
export function seoulLocalToIso(value: string): string | null {
  const m = LOCAL.exec(value);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const utc = Date.UTC(y, mo - 1, d, h - 9, mi);
  const back = new Date(utc + 9 * 3_600_000);
  if (back.getUTCDate() !== d || back.getUTCMonth() !== mo - 1) return null; // 31 Nov and friends
  return new Date(utc).toISOString();
}

/** An instant → "Sat 7 Nov, 3:00 pm" in Seoul time. */
export function formatSeoul(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Seoul",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

/** The latest value for the picker: 60 days ahead in Seoul (the database's limit). */
export function seoulPickerMax(now: Date = new Date()): string {
  const seoul = new Date(now.getTime() + 9 * 3_600_000 + 60 * 86_400_000 - 3_600_000);
  return `${seoul.toISOString().slice(0, 13)}:00`;
}

/** The earliest value for the picker: the next full hour in Seoul. */
export function seoulPickerMin(now: Date = new Date()): string {
  const seoul = new Date(now.getTime() + 9 * 3_600_000 + 3_600_000);
  return `${seoul.toISOString().slice(0, 13)}:00`;
}

/** Whether an instant has passed (read on the server, per request). */
export const isPast = (iso: string, now: Date = new Date()) => new Date(iso).getTime() <= now.getTime();

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A quick choice for the meet-up time: what the button says, and the picker value it sets. */
export type QuickTime = { label: string; value: string };

/**
 * A few common meet-up times, so nobody has to wrestle a phone's date-time
 * picker: tomorrow at 6 pm, and the coming Saturday and Sunday at 2 pm, in
 * time order. `today` is Seoul's date (YYYY-MM-DD); the picker's bounds (Seoul
 * time, from the server) filter them, so it never offers a time the picker or
 * the database would refuse. Worked out when the page renders: a page left
 * open past midnight says "Tomorrow" for what is now today (the database
 * still refuses a time that has passed).
 */
export function quickTimes(today: string, minAt: string, maxAt: string): QuickTime[] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
  if (!m || !LOCAL.test(minAt) || !LOCAL.test(maxAt)) return [];
  const [, y, mo, d] = m.map(Number);
  // Dates are counted in UTC, so the machine's own timezone never matters.
  const tomorrow = new Date(Date.UTC(y, mo - 1, d + 1));
  const iso = (date: Date, hour: number) => `${date.toISOString().slice(0, 10)}T${String(hour).padStart(2, "0")}:00`;
  const name = (date: Date) => (date.getTime() === tomorrow.getTime() ? "Tomorrow" : `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`);
  const hourLabel = (hour: number) => `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;

  // Tomorrow at 6 pm; Saturday and Sunday at 2 pm, on or after tomorrow. (Different hours, so never the same time twice.)
  const weekend = [6, 0].map((weekday) => new Date(tomorrow.getTime() + ((weekday - tomorrow.getUTCDay() + 7) % 7) * 86_400_000));
  return [
    { date: tomorrow, hour: 18 },
    ...weekend.map((date) => ({ date, hour: 14 })),
  ]
    .map((o) => ({ label: `${name(o.date)}, ${hourLabel(o.hour)}`, value: iso(o.date, o.hour) }))
    .filter((o) => o.value >= minAt && o.value <= maxAt)
    .sort((a, b) => a.value.localeCompare(b.value));
}
