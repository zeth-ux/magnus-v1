"use client";

import { useActionState, useRef, useState } from "react";
import { agreeMeetup, proposeMeetup, type MeetupState } from "./meetup-actions";
import { useAnnounce } from "./announcer";
import { inputClass } from "@/components/app/field";
import type { QuickTime } from "@/lib/activity/meetup-time";

/** A live meet-up card. `when` is formatted on the server (no Intl differences between server and phone). */
export type Meetup = {
  id: string;
  proposed_by: string;
  place: string;
  when: string;
  expired: boolean;
  note: string | null;
  status: "proposed" | "agreed";
};

/** Public places pilot readers already use, offered as one-tap choices; any other place can be typed. */
const PLACES = ["Hanyang Univ. at Ansan station", "Jungang station", "Gojan station", "Ansan station", "ERICA library entrance", "Sa-dong café street"];
const PLACE_OPTIONS = PLACES.map((p) => ({ label: p, value: p }));

/**
 * One-tap choices under a field: toggle buttons, pressed when the field holds
 * that value. Tapping fills the field; tapping the pressed one clears it.
 * Focus stays on the chip (moving it to the field would open the phone's keyboard).
 */
function Choices({ label, options, value, onPick }: { label: string; options: { label: string; value: string }[]; value: string; onPick: (value: string) => void }) {
  if (options.length === 0) return null;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onPick(value === o.value ? "" : o.value)}
          className={`min-h-11 rounded-[2px] border px-3 text-[14px] leading-tight ${value === o.value ? "border-cobalt-fill bg-cobalt-fill text-white" : "border-ink/40 text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Where and when to meet, for one request. Shows the live suggestion and lets
 * the other reader agree, or either reader suggest something else. The parent
 * keys it by the live card's id, so a new suggestion starts a fresh card;
 * results are announced through the page's Announcer, which outlives the card.
 */
export function MeetupCard({
  request,
  meetup,
  me,
  other,
  title,
  purpose,
  minAt,
  maxAt,
  times,
}: {
  request: string;
  meetup: Meetup | null;
  me: string;
  other: string;
  title: string;
  purpose: "handover" | "return";
  /** Earliest and latest pickable times, worked out on the server (no clock reads while rendering). */
  minAt: string;
  maxAt: string;
  /** One-tap times (quickTimes), worked out with the bounds. */
  times: QuickTime[];
}) {
  const announce = useAnnounce();
  const [editing, setEditing] = useState(false);
  const changeButton = useRef<HTMLButtonElement>(null);
  const [proposeState, propose, proposing] = useActionState<MeetupState, FormData>(async (prev, form) => {
    const next = await proposeMeetup(prev, form);
    if (next.status === "done") announce(`${title}: ${next.message}`);
    return next;
  }, { status: "idle" });
  const [agreeState, agree, agreeing] = useActionState<MeetupState, FormData>(async (prev, form) => {
    const next = await agreeMeetup(prev, form);
    if (next.status === "done") announce(`${title}: ${next.message}`);
    return next;
  }, { status: "idle" });

  const values = proposeState.status === "error" ? proposeState.values : undefined;
  // Place and time are controlled, so the one-tap choices can fill them and show which is picked.
  // They keep what the reader entered after a refused suggestion (`values` now only refills the note),
  // and a draft survives "Keep the current one" and reopening; a new card (keyed by id) starts empty.
  const [place, setPlace] = useState("");
  const [at, setAt] = useState("");
  const showForm = editing || !meetup;
  const theirs = meetup && meetup.proposed_by !== me;
  const changeLabel = meetup?.status === "agreed" ? "Change it" : "Suggest another";
  const error = proposeState.status === "error" ? proposeState.message : agreeState.status === "error" ? agreeState.message : "";

  return (
    <div className="flex flex-col gap-3 card p-4">
      <p className="text-[15px] font-semibold">{purpose === "handover" ? "Meet-up" : "Meet-up to return it"}</p>
      {/* Safety at the moment it matters (docs/research/2026-11-05-best-practice.md: Olio, Craigslist). */}
      <p className="text-[14px] leading-snug text-muted">Meet somewhere public, like a station or a café, and tell a friend where you&apos;re going.</p>

      {meetup ? (
        <div className="flex flex-col gap-1">
          <p className="font-display text-[17px]">
            {meetup.place} · {meetup.when}
          </p>
          {meetup.note ? <p className="text-[15px] text-ink/80">&ldquo;{meetup.note}&rdquo;</p> : null}
          <p className="text-[15px] text-ink/80">
            {meetup.expired
              ? "That time has passed. Suggest a new one."
              : meetup.status === "agreed"
                ? "Agreed by both of you."
                : theirs
                  ? `${other} suggested this.`
                  : `You suggested this. Waiting for ${other}.`}
          </p>
        </div>
      ) : (
        <p className="text-[15px] text-ink/80">No place or time yet. Suggest one.</p>
      )}

      {meetup && !editing ? (
        <div className="flex flex-wrap items-center gap-3">
          {theirs && meetup.status === "proposed" && !meetup.expired ? (
            <form action={agree}>
              <input type="hidden" name="meetup" value={meetup.id} />
              <button
                type="submit"
                disabled={agreeing}
                aria-label={`Sounds good: ${title}`}
                className="btn-primary disabled:opacity-60"
              >
                Sounds good
              </button>
            </form>
          ) : null}
          <button
            ref={changeButton}
            type="button"
            onClick={() => setEditing(true)}
            aria-label={`${changeLabel}: ${title}`}
            className="btn-quiet"
          >
            {changeLabel}
          </button>
          {meetup.status === "agreed" && !meetup.expired ? (
            // A plain link (not next/link): it opens a calendar file, nothing to prefetch.
            <a href={`/activity/calendar?request=${request}&what=meetup`} className="h-11 content-center px-1 text-[15px] font-semibold underline underline-offset-4">
              Add to calendar<span className="sr-only"> (meet-up for {title})</span>
            </a>
          ) : null}
        </div>
      ) : null}
      {meetup?.status === "agreed" && !meetup.expired && !editing ? (
        <p className="text-[14px] text-muted">Changed the plan? Add it again and your calendar updates.</p>
      ) : null}

      {showForm ? (
        <form action={propose} className="flex flex-col gap-3">
          <input type="hidden" name="request" value={request} />
          <div className="flex flex-col gap-2">
            <label htmlFor={`place-${request}`} className="text-[15px] font-semibold">
              Where
            </label>
            <input
              id={`place-${request}`}
              name="place"
              required
              maxLength={80}
              // Opening the form replaces the button that had focus: continue here.
              autoFocus={editing}
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              placeholder="A café or station"
              aria-describedby={error ? `meetup-error-${request}` : undefined}
              className={inputClass}
            />
            <Choices label={`Public places (${title})`} options={PLACE_OPTIONS} value={place} onPick={setPlace} />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor={`at-${request}`} className="text-[15px] font-semibold">
              When (Korea time)
            </label>
            <input
              id={`at-${request}`}
              name="at"
              type="datetime-local"
              required
              min={minAt}
              max={maxAt}
              value={at}
              onChange={(e) => setAt(e.target.value)}
              className={inputClass}
            />
            <Choices label={`Common times (${title})`} options={times} value={at} onPick={setAt} />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor={`note-${request}`} className="text-[15px] font-semibold">
              Note (optional)
            </label>
            <input id={`note-${request}`} name="note" maxLength={200} defaultValue={values?.note ?? ""} placeholder="How they'll recognise you" className={inputClass} />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={proposing} className="btn-primary disabled:opacity-60">
              {proposing ? "Sending…" : "Suggest this"}
            </button>
            {meetup ? (
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  // Give focus back to the button that opened the form.
                  requestAnimationFrame(() => changeButton.current?.focus());
                }}
                className="h-11 px-2 text-[15px] font-semibold underline underline-offset-4"
              >
                Keep the current one
              </button>
            ) : null}
          </div>
        </form>
      ) : null}

      <p id={`meetup-error-${request}`} role={error ? "alert" : undefined} className="text-[15px] text-vermilion">
        {error}
      </p>
    </div>
  );
}
