"use client";

import { startTransition, useActionState, useEffect, useLayoutEffect, useRef } from "react";
import { requestCopy, type RequestState } from "../actions";
import { inputClass } from "@/components/app/field";

/** The open states a request of yours can be in (the book page only asks for these). */
export type AskedStatus = "requested" | "accepted" | "on_loan";

/** Where your open request for this book stands, in words. */
const ASKED: Record<AskedStatus, string> = {
  requested: "You've asked for this book. Waiting for the owner to answer.",
  accepted: "The owner accepted. Agree where and when to meet, then confirm the handover in Activity.",
  on_loan: "You're borrowing this book.",
};

/** The form's action: send a request, or forget the last answer (when the page is left). */
async function requestOrReset(prev: RequestState, payload: FormData | "reset"): Promise<RequestState> {
  return payload === "reset" ? { status: "idle" } : requestCopy(prev, payload);
}

/**
 * Ask for a copy. For a lend, pick a return date within the owner's limit.
 * If you've already asked (`asked`, from the server), it says where that stands instead.
 *
 * The server decides what shows. Right after sending, the page refreshes and
 * `asked` arrives as "requested" together with the action's answer; only then
 * does it say "Request sent." (and move focus there), because this stays the
 * same component across the refresh. When you leave the page, Next keeps it
 * hidden rather than unmounting it (Cache Components); the layout-effect
 * cleanup forgets the answer then, so coming back later shows the truth, not
 * an old "Request sent." (Next's guide: "Resetting stale status messages").
 */
export function RequestForm({
  copyId,
  mode,
  minDate,
  maxDate,
  asked = null,
}: {
  copyId: string;
  mode: "give" | "lend";
  minDate: string;
  maxDate: string;
  asked?: AskedStatus | null;
}) {
  const [state, action, pending] = useActionState<RequestState, FormData | "reset">(requestOrReset, { status: "idle" });
  const done = useRef<HTMLParagraphElement>(null);
  const justSent = state.status === "requested" && asked === "requested";

  // The form (and its focused button) is replaced by the confirmation: move focus to it.
  useEffect(() => {
    if (justSent) done.current?.focus();
  }, [justSent]);

  // Runs only when the page is hidden or left: forget "Request sent." so it can't come back stale.
  // (Only after a successful send, once; a half-typed date or an error message is kept.)
  const sent = useRef(false);
  useEffect(() => {
    if (state.status === "requested") sent.current = true;
  }, [state.status]);
  useLayoutEffect(
    () => () => {
      if (sent.current) {
        sent.current = false;
        startTransition(() => action("reset"));
      }
    },
    [action],
  );

  if (justSent) {
    return (
      <p ref={done} tabIndex={-1} role="status" className="card p-6 text-[17px] leading-relaxed text-ink outline-none">
        Request sent. The owner will accept or decline; you&apos;ll agree a meet-up once they accept.
      </p>
    );
  }

  if (asked) {
    return (
      <p role="status" className="card p-5 text-[16px] leading-[1.5]">
        {ASKED[asked]}
      </p>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="copyId" value={copyId} />
      {mode === "lend" ? (
        <div className="flex max-w-[18rem] flex-col gap-2">
          <label htmlFor="returnBy" className="text-[15px] font-semibold">
            I&apos;ll return it by
          </label>
          <input
            id="returnBy"
            name="returnBy"
            type="date"
            required
            min={minDate}
            max={maxDate}
            defaultValue={maxDate}
            aria-describedby="returnBy-hint"
            className={inputClass}
          />
          <p id="returnBy-hint" className="text-[15px] text-ink/70">
            Any day up to {new Date(`${maxDate}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}.
          </p>
        </div>
      ) : null}
      {state.status === "error" ? (
        <p role="alert" className="text-[15px] text-vermilion">
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="btn-primary self-start disabled:opacity-60"
      >
        {pending ? "Sending…" : mode === "give" ? "Request this book" : "Ask to borrow it"}
      </button>
      <p className="text-[15px] text-ink/70">
        {mode === "give"
          ? "Taking it spends 1 credit, at the handover."
          : "Borrowing holds 1 credit from the handover until you bring it back."}
      </p>
    </form>
  );
}
