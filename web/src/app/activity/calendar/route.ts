import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/supabase/user";
import { buildIcs, type CalendarEvent } from "@/lib/activity/calendar";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type RequestRow = {
  id: string;
  mode: "give" | "lend";
  status: string;
  return_by: string | null;
  owner_id: string;
  requester_id: string;
  copy: { books: { title: string } | null } | null;
  owner: { display_name: string } | null;
  requester: { display_name: string } | null;
};

const refuse = (status: number, message: string) =>
  new NextResponse(message, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "private, no-store" } });

/**
 * GET /activity/calendar?request=<id>&what=meetup|due → a calendar file (.ics)
 * for an agreed meet-up or a loan's due date. Read with the reader's own
 * session, so Row Level Security decides: only the two people in a request
 * get anything (anyone else gets "not found"). The proxy already sends
 * signed-out visitors to sign in (everything under /activity is protected).
 */
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("request") ?? "";
  const what = request.nextUrl.searchParams.get("what");
  if (!UUID.test(id) || (what !== "meetup" && what !== "due")) return refuse(400, "That link isn't right.");

  const { supabase, user } = await getSessionUser();
  if (!supabase || !user) return refuse(401, "Sign in to add this to your calendar.");

  const { data, error } = await supabase
    .from("requests")
    .select("id, mode, status, return_by, owner_id, requester_id, copy:copies(books(title)), owner:profiles!requests_owner_id_fkey(display_name), requester:profiles!requests_requester_id_fkey(display_name)")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("[calendar] request", error.code);
    return refuse(503, "Couldn't load that just now. Try again in a moment.");
  }
  const row = data as unknown as RequestRow | null;
  if (!row || (row.owner_id !== user.id && row.requester_id !== user.id)) return refuse(404, "Not found.");

  const title = row.copy?.books?.title ?? "a book";
  const iOwn = row.owner_id === user.id;
  const other = (iOwn ? row.requester?.display_name : row.owner?.display_name) ?? "the other reader";
  let event: CalendarEvent;

  if (what === "meetup") {
    // Only an agreed meet-up for the step the request is at (handover, or the return of a lent book).
    const purpose = row.status === "accepted" ? "handover" : row.status === "on_loan" ? "return" : null;
    if (!purpose) return refuse(404, "There's no meet-up to add.");
    const { data: meetup, error: meetupError } = await supabase
      .from("meetups")
      .select("place, meet_at, purpose, status, created_at")
      .eq("request_id", row.id)
      .eq("status", "agreed")
      // Like the card: a meet-up whose time has passed isn't offered.
      .gt("meet_at", new Date().toISOString())
      .maybeSingle();
    if (meetupError) {
      console.error("[calendar] meetup", meetupError.code);
      return refuse(503, "Couldn't load that just now. Try again in a moment.");
    }
    const m = meetup as { place: string; meet_at: string; purpose: string; created_at: string } | null;
    if (!m || m.purpose !== purpose) return refuse(404, "There's no agreed meet-up to add.");
    const step = purpose === "handover" ? (iOwn ? `hand over ${title}` : `pick up ${title}`) : iOwn ? `get ${title} back` : `return ${title}`;
    event = {
      kind: "meetup",
      uid: `${row.id}-${purpose}@bayu`,
      // Each new suggestion is a new row, so its creation time only grows: calendars read it as an update.
      sequence: Math.floor(Date.parse(m.created_at) / 1000) || 0,
      title: `Bayu: meet ${other} to ${step}`,
      place: m.place,
      at: m.meet_at,
      description: `Meet ${other} at ${m.place} to ${step}. Plans can change: check Bayu's Activity before you go, and confirm the handover there afterwards. Meet somewhere public and tell a friend where you're going.`,
    };
  } else {
    if (row.mode !== "lend" || row.status !== "on_loan" || !row.return_by) return refuse(404, "There's no due date to add.");
    event = {
      kind: "due",
      uid: `${row.id}-due@bayu`,
      // More time only ever moves the date later, so the day number only grows.
      sequence: Math.floor(Date.parse(`${row.return_by}T00:00:00Z`) / 86_400_000),
      title: iOwn ? `Bayu: ${title} is due back from ${other}` : `Bayu: return ${title} to ${other}`,
      date: row.return_by,
      description: iOwn
        ? `${other} borrowed ${title} and is due to return it today.`
        : `You borrowed ${title} from ${other}. It's due today. Need longer? Ask for more time in Bayu's Activity (then add the new date again).`,
    };
  }

  return new NextResponse(buildIcs(event, new Date()), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      // Inline, not attachment: phones (iOS above all, and the installed app) offer "Add to Calendar"
      // for a calendar page they open, but file a download away where it's easy to miss.
      "content-disposition": `inline; filename="bayu-${what === "meetup" ? "meet-up" : "due-date"}.ics"`,
      // Personal: never cached by a shared cache.
      "cache-control": "private, no-store",
    },
  });
}
