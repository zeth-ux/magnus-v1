// A tiny fake Supabase for the browser smoke tests: just enough of Auth and
// PostgREST for every page to render. Not real data, no real security.
//
// - Sign in with any email, then the code 123456 (any other code is "expired").
// - busy@example.com gets "too many emails" (Supabase's 429), to test that message.
// - The JWT is unsigned in any meaningful way: the app never checks it locally
//   (getClaims on an HS256 token asks /auth/v1/user, which answers here).
import http from "node:http";
import { BUSY_EMAIL, FAKE_PORT, GOOD_CODE, SCANNED_ISBN, SCANNED_TITLE } from "./constants.mjs";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
/** Two readers who ask for my book (Educated), so an owner can choose between them. */
const HAFIZ = "33333333-3333-4333-8333-333333333333";
const NADIA = "44444444-4444-4444-8444-444444444444";

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const JWT = [
  b64url({ alg: "HS256", typ: "JWT" }),
  b64url({ sub: ME, aud: "authenticated", role: "authenticated", exp: 9999999999, iat: 1, email: "reader@example.com", session_id: "s1" }),
  "fake-signature",
].join(".");

const user = {
  id: ME,
  aud: "authenticated",
  role: "authenticated",
  email: "reader@example.com",
  app_metadata: {},
  user_metadata: {},
  created_at: "2026-10-01T00:00:00Z",
};
const session = { access_token: JWT, refresh_token: "refresh-1", expires_in: 3600, expires_at: 9999999999, token_type: "bearer", user };

const books = [
  ["The Remains of the Day", ["Kazuo Ishiguro"], "give", null, "Aina", "Near Hanyang ERICA", "Read it on the 4 bus. The ending got me."],
  ["Circe", ["Madeline Miller"], "lend", "4_weeks", "Hafiz", "Jungang station", ""],
  ["Pachinko", ["Min Jin Lee"], "lend", "2_months", "Sofea", "Sangnok-su", "Long, worth every page."],
  ["Normal People", ["Sally Rooney"], "give", null, "Danial", "Gojan", ""],
  ["The Vegetarian", ["Han Kang"], "lend", "2_weeks", "Mei", "Near Hanyang ERICA", ""],
  ["Educated", ["Tara Westover"], "give", null, "Aina", "Near Hanyang ERICA", ""],
];
const rows = books.map((b, i) => ({
  copy_id: `0000000${i}-0000-4000-8000-00000000000${i}`,
  isbn: `978000000000${i}`,
  title: b[0],
  authors: b[1],
  mode: b[2],
  lend_max: b[3],
  note: b[6] || null,
  owner_id: i === 5 ? ME : OTHER,
  owner_name: b[4],
  area: b[5],
}));
/** A listing as a signed-out visitor sees it (public_search_shelf), and one book's page (public_copy). */
const publicRow = (r) => ({ copy_id: r.copy_id, isbn: r.isbn, title: r.title, authors: r.authors, cover_url: null, mode: r.mode, lend_max: r.lend_max, condition: "good", area: r.area });
const publicCopy = (r) => ({ ...publicRow(r), published_year: 2018 });
const copyRow = (id) => {
  const r = rows.find((x) => x.copy_id === id) ?? rows[0];
  return {
    id: r.copy_id,
    isbn: r.isbn,
    mode: r.mode,
    lend_max: r.lend_max,
    condition: "good",
    note: r.note,
    status: "available",
    owner_id: r.owner_id,
    books: { title: r.title, authors: r.authors, published_year: 2010 },
    profiles: { display_name: r.owner_name, area: r.area },
  };
};
const request = (i, mode, status, owner, requester) => ({
  id: `a000000${i}-0000-4000-8000-000000000000`,
  mode,
  status,
  return_by: mode === "lend" ? "2026-12-01" : null,
  owner_id: owner,
  requester_id: requester,
  owner_handed_over: false,
  requester_received: false,
  owner_got_back: false,
  requester_returned: false,
  updated_at: "2026-11-04T10:00:00Z",
  copy_id: rows[i].copy_id,
  copy: { id: rows[i].copy_id, status: status === "on_loan" ? "on_loan" : status === "handed_over" ? "paused" : "available", lend_max: rows[i].lend_max ?? "4_weeks", books: { title: rows[i].title } },
  owner: { display_name: owner === ME ? "Zarith" : rows[i].owner_name },
  requester: { display_name: requester === ME ? "Zarith" : requester === NADIA ? "Nadia" : "Hafiz" },
});

/**
 * Requests, meet-ups, "more time" asks and ratings are state, changed through
 * the same functions the app calls (request_copy … rate_handover, below), so
 * the request flow and a whole lend can be clicked through
 * (e2e/request-flow.spec.ts). POST /__reset puts them back (the flow test and
 * global setup call it); POST /__as plays another reader; GET /__state shows it all.
 * To start: two readers (Hafiz, Nadia) asking for my book, a book I'm borrowing
 * (Circe) and a give I've been promised (Normal People).
 *
 * The flow test changes The Remains of the Day (copy 0), Pachinko (copy 2, and
 * its meet-ups, asks and rating) and the two requests for Educated, and runs
 * after the other projects; other tests mustn't assert on those.
 */
const startingRequests = () => [
  request(5, "give", "requested", ME, HAFIZ),
  request(1, "lend", "on_loan", OTHER, ME),
  request(3, "give", "accepted", OTHER, ME),
  { ...request(5, "give", "requested", ME, NADIA), id: "a0000009-0000-4000-8000-000000000000", updated_at: "2026-11-02T10:00:00Z" },
];
/** A meet-up card on the give that's been accepted, waiting for me to agree. Always nine days ahead. */
const startingMeetups = () => [
  {
    id: "b0000001-0000-4000-8000-000000000000",
    request_id: request(3, "give", "accepted", OTHER, ME).id,
    purpose: "handover",
    proposed_by: OTHER,
    place: "Jungang station, exit 2",
    meet_at: new Date(Date.now() + 9 * 86_400_000).toISOString(),
    note: null,
    status: "proposed",
    created_at: "2026-11-05T10:00:00Z",
  },
];
let requests = startingRequests();
let meetups = startingMeetups();
let extensions = [];
let ratings = [];
let made = 0;
/** A new id for something the fake creates (a valid UUID: prefix letter + 7 digits). */
const newId = (prefix) => {
  made += 1;
  return `${prefix}${String(made).padStart(7, "0")}-0000-4000-8000-000000000000`;
};
/** Today in Seoul (YYYY-MM-DD), like public.today(). */
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** Lend periods in days: the same numbers as src/lib/books/lend.ts and public.lend_max_days(). */
const LEND_DAYS = { "2_weeks": 14, "4_weeks": 28, "2_months": 61 };
/** A date as Postgres's to_char(d, 'FMDD Mon') prints it ("25 Dec"; Intl would say "Sept"). */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ddMon = (date) => `${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;

/** A Bayu database error, as PostgREST returns it (hint "bayu": the app shows the message). */
class BayuError extends Error {
  constructor(message, code = "P0001") {
    super(message);
    this.body = { code, message, hint: "bayu", details: null };
  }
}

/** Which rows a PostgREST query asks for: the filters the app uses (eq, in, not.in). */
function matches(row, params) {
  for (const [key, value] of params) {
    if (["select", "order", "limit", "or", "offset"].includes(key)) continue;
    if (!(key in row)) {
      console.error(`[fake supabase] unhandled filter ${key}=${value}`);
      continue;
    }
    const field = row[key];
    if (value.startsWith("eq.")) {
      if (String(field) !== value.slice(3)) return false;
    } else if (value.startsWith("in.(")) {
      if (!value.slice(4, -1).split(",").includes(String(field))) return false;
    } else if (value.startsWith("not.in.(")) {
      if (value.slice(8, -1).split(",").includes(String(field))) return false;
    } else if (value.startsWith("gt.")) {
      // Timestamps compare as ISO strings (the app and the fake both write toISOString()).
      if (!(String(field) > value.slice(3))) return false;
    } else {
      // An operator this fake doesn't know: say so, or a page could quietly show the wrong rows.
      console.error(`[fake supabase] unhandled filter ${key}=${value}`);
    }
  }
  return true;
}


/** A request `me` takes part in, or "request not found" (as the real functions say for anyone else's). */
const participantOf = (id, me) => {
  const r = requests.find((x) => x.id === id);
  if (!r || ![r.requester_id, r.owner_id].includes(me)) throw new BayuError("request not found", "P0002");
  return r;
};
/** Change a request and mark it as just updated (Activity sorts by that). */
const touch = (r, changes) => Object.assign(r, changes, { updated_at: new Date().toISOString() });
/** The requests_close_open_extensions trigger: once a loan ends or a return has started, an open ask closes. */
const closeOpenAsks = (r) => {
  if (r.status === "on_loan" && !r.requester_returned && !r.owner_got_back) return;
  for (const e of extensions) if (e.request_id === r.id && e.status === "asked") Object.assign(e, { status: "closed", decided_at: new Date().toISOString() });
};
/** Test-only stand-ins for the other people in a flow (POST /__as). */
const PEOPLE = { me: ME, other: OTHER, hafiz: HAFIZ, nadia: NADIA };

const RPC = {
  // The real functions' checks (supabase/migrations/*.sql), in their words and order. Each takes
  // the acting reader (`me`: me unless a test plays the other side with POST /__as). Not here
  // (tested against Postgres in src/db/*.test.ts): copy status (every fake copy is listed and
  // available), credits and the open-request and borrowing limits (also at handover), "later
  // than the owner allows" when asking, report_not_returned and withdraw_copy.
  request_copy: ({ p_copy, p_return_by }, me = ME) => {
    const r = rows.find((x) => x.copy_id === p_copy);
    if (!r) throw new BayuError("that book is no longer listed", "P0002");
    if (r.owner_id === me) throw new BayuError("that is your own book");
    if (requests.some((x) => x.copy_id === p_copy && x.requester_id === me && ["requested", "accepted"].includes(x.status))) {
      throw new BayuError("you already asked for this book", "23505");
    }
    // The Vegetarian stands in for "no credit left", so the error message can be tested.
    if (r.title === "The Vegetarian") throw new BayuError("you need 1 available credit: list a book first");
    if (r.mode === "lend" && (!p_return_by || p_return_by <= today())) throw new BayuError("pick a return date after today");
    const id = newId("c");
    requests.unshift({ ...request(rows.indexOf(r), r.mode, "requested", r.owner_id, me), id, return_by: r.mode === "lend" ? p_return_by : null, updated_at: new Date().toISOString() });
    return id;
  },
  respond_request: ({ p_request, p_accept }, me = ME) => {
    const r = requests.find((x) => x.id === p_request);
    if (!r || r.owner_id !== me) throw new BayuError("request not found", "P0002");
    if (r.status === "accepted" && p_accept) return r.status;
    if (r.status === "declined" && !p_accept) return r.status;
    if (r.status !== "requested") throw new BayuError("this request was already answered");
    if (p_accept && requests.some((x) => x.copy_id === r.copy_id && ["accepted", "on_loan"].includes(x.status))) {
      throw new BayuError("you already accepted another reader for this book");
    }
    return touch(r, { status: p_accept ? "accepted" : "declined" }).status;
  },
  cancel_request: ({ p_request }, me = ME) => {
    const r = participantOf(p_request, me);
    if (r.status === "cancelled") return r.status;
    if (!["requested", "accepted"].includes(r.status)) throw new BayuError("this request can no longer be cancelled");
    return touch(r, { status: "cancelled" }).status;
  },
  // supabase/migrations/20261101000300_meetups.sql
  propose_meetup: ({ p_request, p_place, p_at, p_note }, me = ME) => {
    const r = participantOf(p_request, me);
    if (!["accepted", "on_loan"].includes(r.status)) throw new BayuError("meet-ups are for accepted requests and books on loan");
    const place = (p_place ?? "").trim();
    if (place.length < 2 || place.length > 80) throw new BayuError("say where to meet (2 to 80 characters)");
    if (!p_at || Number.isNaN(Date.parse(p_at)) || Date.parse(p_at) <= Date.now()) throw new BayuError("pick a time in the future");
    if (Date.parse(p_at) > Date.now() + 60 * 86_400_000) throw new BayuError("pick a time in the next 60 days");
    if (p_note != null && p_note.length > 200) throw new BayuError("keep the note to 200 characters");
    if (meetups.filter((m) => m.request_id === p_request).length >= 20) throw new BayuError("that is a lot of suggestions: agree one of them, or talk it through");
    for (const m of meetups) if (m.request_id === p_request && ["proposed", "agreed"].includes(m.status)) m.status = "replaced";
    const id = newId("d");
    meetups.push({ id, request_id: p_request, purpose: r.status === "accepted" ? "handover" : "return", proposed_by: me, place, meet_at: new Date(p_at).toISOString(), note: (p_note ?? "").trim() || null, status: "proposed", created_at: new Date().toISOString() });
    return id;
  },
  agree_meetup: ({ p_meetup }, me = ME) => {
    const m = meetups.find((x) => x.id === p_meetup);
    const r = m && requests.find((x) => x.id === m.request_id);
    if (!m || !r || ![r.requester_id, r.owner_id].includes(me)) throw new BayuError("meet-up not found", "P0002");
    if (m.status === "agreed") return m.status;
    if (m.status !== "proposed") throw new BayuError("this meet-up was changed: look at the newest one");
    if (m.proposed_by === me) throw new BayuError("the other reader needs to agree to your suggestion");
    if (!["accepted", "on_loan"].includes(r.status) || m.purpose !== (r.status === "accepted" ? "handover" : "return")) {
      throw new BayuError("this suggestion is out of date: suggest a new one");
    }
    if (Date.parse(m.meet_at) <= Date.now()) throw new BayuError("that time has passed: suggest another");
    m.status = "agreed";
    return m.status;
  },
  // R1-R3 (core.sql): each side taps; when both have, the book changes hands.
  confirm_handover: ({ p_request }, me = ME) => {
    const r = participantOf(p_request, me);
    if (["handed_over", "on_loan", "returned", "forfeited"].includes(r.status)) return r.status;
    if (r.status !== "accepted") throw new BayuError("the owner has to accept first");
    // Work out the taps first and save once: a raise in Postgres rolls the whole function back.
    const taps = me === r.owner_id ? { owner_handed_over: true } : { requester_received: true };
    const both = { owner_handed_over: r.owner_handed_over, requester_received: r.requester_received, ...taps };
    if (!(both.owner_handed_over && both.requester_received)) return touch(r, taps).status;
    if (r.mode === "lend" && r.return_by <= today()) throw new BayuError("the return date has passed: agree a new date and request again");
    touch(r, { ...taps, status: r.mode === "give" ? "handed_over" : "on_loan" });
    // A give moves the copy to the reader (paused on their shelf); a lend is on loan.
    r.copy = { ...r.copy, status: r.mode === "give" ? "paused" : "on_loan" };
    if (r.mode === "give") {
      const row = rows.find((x) => x.copy_id === r.copy_id);
      if (row) row.owner_id = r.requester_id;
    }
    for (const x of requests) if (x !== r && x.copy_id === r.copy_id && ["requested", "accepted"].includes(x.status)) touch(x, { status: "cancelled" });
    return r.status;
  },
  confirm_return: ({ p_request }, me = ME) => {
    const r = participantOf(p_request, me);
    if (["returned", "forfeited"].includes(r.status)) return r.status;
    if (r.status !== "on_loan") throw new BayuError("this book is not on loan");
    touch(r, me === r.owner_id ? { owner_got_back: true } : { requester_returned: true });
    // Like the requests_close_open_extensions trigger: the first return tap closes an open ask.
    closeOpenAsks(r);
    if (!(r.owner_got_back && r.requester_returned)) return r.status;
    r.copy = { ...r.copy, status: "available" };
    return touch(r, { status: "returned" }).status;
  },
  // supabase/migrations/20261101000700_extensions.sql
  ask_extension: ({ p_request, p_new_date }, me = ME) => {
    const r = participantOf(p_request, me);
    if (me !== r.requester_id) throw new BayuError("only the reader borrowing the book can ask for more time");
    if (r.status !== "on_loan" || r.mode !== "lend") throw new BayuError("you can ask for more time only while you are borrowing the book");
    if (r.requester_returned || r.owner_got_back) throw new BayuError("this book is already being returned");
    const open = extensions.find((e) => e.request_id === r.id && e.status === "asked");
    if (open && open.new_return_by === p_new_date) return open.id;
    if (!p_new_date || p_new_date <= r.return_by) throw new BayuError(`pick a date after the current due date (${ddMon(r.return_by)})`);
    if (p_new_date <= today()) throw new BayuError("pick a date after today");
    const maxDays = LEND_DAYS[r.copy.lend_max] ?? 183;
    if (p_new_date > addDays(today(), maxDays)) throw new BayuError(`that is longer than the owner lends this book for (${maxDays} days from today)`);
    if (extensions.filter((e) => e.request_id === r.id).length >= 5) throw new BayuError("you've asked for more time on this book 5 times: talk to the owner");
    if (open) Object.assign(open, { status: "replaced", decided_at: new Date().toISOString() });
    const id = newId("e");
    extensions.push({ id, request_id: r.id, asked_by: me, old_return_by: r.return_by, new_return_by: p_new_date, status: "asked", created_at: new Date().toISOString(), decided_at: null });
    touch(r, {});
    return id;
  },
  answer_extension: ({ p_extension, p_approve }, me = ME) => {
    const e = extensions.find((x) => x.id === p_extension);
    const r = e && requests.find((x) => x.id === e.request_id);
    if (!e || !r || ![r.requester_id, r.owner_id].includes(me)) throw new BayuError("request not found", "P0002");
    if (me !== r.owner_id) throw new BayuError("only the owner can answer this");
    if (p_approve == null) throw new BayuError("choose yes or no");
    if (e.status === "approved" && p_approve) return e.status;
    if (e.status === "declined" && !p_approve) return e.status;
    if (e.status === "closed" || r.status !== "on_loan" || r.requester_returned || r.owner_got_back) throw new BayuError("this book is already being returned");
    if (e.status !== "asked") throw new BayuError("that ask was changed: refresh to see the latest");
    if (p_approve && e.new_return_by <= today()) throw new BayuError("that date has already passed: ask the reader to pick a new one");
    Object.assign(e, { status: p_approve ? "approved" : "declined", decided_at: new Date().toISOString() });
    touch(r, p_approve ? { return_by: e.new_return_by } : {});
    return e.status;
  },
  // supabase/migrations/20261101000500_trust.sql
  rate_handover: ({ p_request, p_up }, me = ME) => {
    if (p_up == null) throw new BayuError("thumbs up or down", "22004");
    const r = participantOf(p_request, me);
    if (!["handed_over", "on_loan", "returned", "forfeited"].includes(r.status)) throw new BayuError("you can rate a handover once the book has changed hands");
    ratings = ratings.filter((x) => !(x.request_id === r.id && x.rater_id === me));
    ratings.push({ request_id: r.id, rater_id: me, thumbs_up: p_up });
    return null;
  },
  search_shelf: () => rows,
  wished_and_available: () => rows,
  // The open shelf (signed out): what public_search_shelf / public_copy return, never owners or notes.
  // Filters like the real function: mode, then title or author containing the query.
  public_search_shelf: (args) => {
    const needle = (args?.p_query ?? "").trim().toLowerCase();
    return rows
      .filter((r) => !args?.p_mode || r.mode === args.p_mode)
      .filter((r) => !needle || `${r.title} ${r.authors.join(" ")}`.toLowerCase().includes(needle))
      .map(publicRow);
  },
  public_copy: (args) => publicCopy(rows.find((r) => r.copy_id === args?.p_copy) ?? rows[1]),
  // The landing shelf: no owners or notes for signed-out visitors.
  public_shelf: () => rows.map((r) => ({ copy_id: r.copy_id, isbn: r.isbn, title: r.title, authors: r.authors, mode: r.mode, lend_max: r.lend_max, area: r.area })),
  setting: () => 183,
  smooth_handovers: () => 2,
  wish_count: () => 1,
  my_waiting_count: () => 2,
  my_credits: () => ({ balance: 3, locked: 1, available: 2 }),
};

/** The reader's library card: one stamp per credit movement (newest first). */
const ledger = () => [
  { id: 3, kind: "lend_lock", delta: 0, locked_delta: 1, ref_id: request(1, "lend", "on_loan", OTHER, ME).id, created_at: "2026-11-04T09:00:00Z" },
  { id: 2, kind: "give_transfer", delta: -1, locked_delta: 0, ref_id: request(3, "give", "accepted", OTHER, ME).id, created_at: "2026-11-03T09:00:00Z" },
  { id: 1, kind: "starter_grant", delta: 1, locked_delta: 0, ref_id: rows[5].copy_id, created_at: "2026-11-01T09:00:00Z" },
];

const server = http.createServer((req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const url = new URL(req.url ?? "/", "http://fake");
    const p = url.pathname;
    const cors = {
      "access-control-allow-origin": req.headers.origin ?? "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "*",
      "access-control-expose-headers": "*",
    };
    if (req.method === "OPTIONS") {
      res.writeHead(204, cors);
      return res.end();
    }
    const single = (req.headers.accept ?? "").includes("vnd.pgrst.object");
    const send = (code, data, headers = {}) => {
      res.writeHead(code, { "content-type": "application/json", "content-range": "0-0/3", ...cors, ...headers });
      res.end(req.method === "HEAD" ? undefined : JSON.stringify(data));
    };
    let body = {};
    try {
      body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
    } catch {
      body = {};
    }

    // Test control: put the requests back as they started.
    if (p === "/__reset" && req.method === "POST") {
      requests = startingRequests();
      meetups = startingMeetups();
      // A give handover moves a copy to its reader: put every copy back with its owner.
      rows.forEach((r, i) => (r.owner_id = i === 5 ? ME : OTHER));
      extensions = [];
      ratings = [];
      made = 0;
      return send(200, { ok: true });
    }
    // Test control: act as someone else (the owner, say), through the same functions.
    // Body: { as: "other" | "hafiz" | "nadia", fn, args }.
    if (p === "/__as" && req.method === "POST") {
      const as = PEOPLE[body.as];
      const fn = RPC[body.fn];
      if (!as || !fn) return send(400, { message: `no such person or function: ${body.as} ${body.fn}` });
      try {
        return send(200, fn(body.args ?? {}, as) ?? null);
      } catch (e) {
        if (e instanceof BayuError) return send(400, e.body);
        throw e;
      }
    }
    // Test control: what the fake holds now (to find a new meet-up's or ask's id).
    if (p === "/__state") return send(200, { requests, meetups, extensions, ratings });

    // Auth
    if (p === "/health") return send(200, { ok: true });
    if (p.startsWith("/auth/v1/user")) return send(200, user);
    if (p.startsWith("/auth/v1/otp")) {
      if (body.email === BUSY_EMAIL) {
        return send(429, { code: "over_email_send_rate_limit", error_code: "over_email_send_rate_limit", msg: "rate limited" }, { "x-sb-error-code": "over_email_send_rate_limit" });
      }
      return send(200, {});
    }
    if (p.startsWith("/auth/v1/verify")) {
      if (body.token === GOOD_CODE) return send(200, session);
      return send(403, { code: "otp_expired", error_code: "otp_expired", msg: "Token has expired or is invalid" }, { "x-sb-error-code": "otp_expired" });
    }
    if (p.startsWith("/auth/v1/token")) return send(200, session);
    if (p.startsWith("/auth/v1/")) return send(200, {});

    // PostgREST
    if (p.startsWith("/rest/v1/rpc/")) {
      const name = p.slice("/rest/v1/rpc/".length);
      const fn = RPC[name];
      // An RPC the fake doesn't know: say so in the test log, or a page could quietly show an empty state.
      if (!fn) console.error(`[fake supabase] unhandled rpc ${name}`);
      try {
        return send(200, fn ? fn(body) : null);
      } catch (e) {
        if (e instanceof BayuError) return send(400, e.body);
        throw e;
      }
    }
    if (p === "/rest/v1/books") {
      const isbn = (url.searchParams.get("isbn") ?? "").replace("eq.", "");
      const book = isbn === SCANNED_ISBN ? { isbn, title: SCANNED_TITLE, authors: ["Kazuo Ishiguro"], cover_url: null, published_year: 2021 } : null;
      return send(200, single ? book : book ? [book] : []);
    }
    if (p === "/rest/v1/copies") {
      // One copy by id (single() or maybeSingle(), which asks for a list of at most one).
      const id = (url.searchParams.get("id") ?? "").replace("eq.", "");
      if (id && !id.startsWith("in.")) return send(200, single ? copyRow(id) : [copyRow(id)]);
      if (single) return send(200, copyRow(id));
      return send(200, rows.filter((r) => r.owner_id === ME).map((r) => copyRow(r.copy_id)));
    }
    // Counts (select with head: true) only read the total in Content-Range.
    if (req.method === "HEAD" && (p === "/rest/v1/requests" || p === "/rest/v1/credit_ledger")) {
      return send(200, null, { "content-range": "*/3" });
    }
    if (p === "/rest/v1/credit_ledger") return send(200, ledger());
    if (p === "/rest/v1/meetups") return send(200, meetups.filter((m) => matches(m, url.searchParams)));
    if (p === "/rest/v1/loan_extensions") return send(200, extensions.filter((e) => matches(e, url.searchParams)));
    if (p === "/rest/v1/handover_ratings") return send(200, ratings.filter((x) => matches(x, url.searchParams)));
    if (p === "/rest/v1/blocks" || p === "/rest/v1/wishlist") return send(200, single ? null : []);
    if (p === "/rest/v1/requests" && !single) {
      const found = requests.filter((r) => matches(r, url.searchParams));
      const limit = Number(url.searchParams.get("limit") ?? "0");
      return send(200, limit ? found.slice(0, limit) : found);
    }
    if (p === "/rest/v1/profiles") {
      const me = { id: ME, display_name: "Zarith", area: "Near Hanyang ERICA" };
      return send(200, single ? me : [me]);
    }
    if (p === "/rest/v1/profile_contacts") return send(200, single ? { id: ME, whatsapp: "+82 10 0000 0000" } : []);
    console.error(`[fake supabase] unhandled ${req.method} ${p}`);
    return send(200, single ? null : []);
  });
});

server.listen(FAKE_PORT, "127.0.0.1", () => console.log(`fake supabase on ${FAKE_PORT}`));
