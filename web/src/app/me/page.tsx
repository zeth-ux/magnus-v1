import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { AppShell, APP_VIEWPORT } from "@/components/app/app-shell";
import { getProfile, requireUser } from "@/lib/supabase/user";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { ProfileForm } from "./profile-form";
import { InstallHint } from "@/components/pwa/install-hint";
import { UnblockButton } from "./unblock-button";
import { toStamps, type LedgerRow } from "@/lib/card/history";

export const metadata: Metadata = { title: "Your profile" };
export const viewport: Viewport = APP_VIEWPORT;

export default function MePage({ searchParams }: PageProps<"/me">) {
  return (
    <AppShell>
      <div className="flex flex-col gap-10">
        <div className="flex flex-col gap-3">
          <h1 className="page-title">
            Your library card
          </h1>
          <p className="max-w-[32rem] text-[17px] leading-relaxed text-ink/80">
            Tell other readers who you are and roughly where you are in Ansan.
          </p>
        </div>
        <Suspense fallback={<p className="text-ink/70">Opening your card…</p>}>
          <Profile searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={null}>
          <Blocked />
        </Suspense>
        <InstallHint />
        <section aria-labelledby="account-heading" className="flex flex-col gap-4">
          <h2 id="account-heading" className="section-title">
            Signing out
          </h2>
          <p className="max-w-[46ch] text-[16px] leading-relaxed text-ink/80">
            Lost your phone, or signed in on a shared computer? &ldquo;Sign out everywhere&rdquo; ends every sign-in to your account, on every device (within the hour at most).
          </p>
          <div className="flex flex-wrap gap-3">
            <form action="/auth/signout" method="post">
              <button type="submit" className="btn-quiet !min-h-11">
                Sign out on this device
              </button>
            </form>
            <form action="/auth/signout" method="post">
              <input type="hidden" name="scope" value="global" />
              <button type="submit" className="btn-quiet !min-h-11 !border-vermilion !text-vermilion hover:!bg-vermilion-fill hover:!text-white">
                Sign out everywhere
              </button>
            </form>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

async function Profile({ searchParams }: Pick<PageProps<"/me">, "searchParams">) {
  const params = await searchParams;
  const nextRaw = Array.isArray(params.next) ? params.next[0] : params.next;
  const next = safeRedirectPath(nextRaw);
  const { supabase, user } = await requireUser("/me");
  const profile = await getProfile(supabase, user.id);
  const { data: contact } = await supabase.from("profile_contacts").select("whatsapp").eq("id", user.id).maybeSingle();
  const { data: credits, error: creditsError } = await supabase
    .rpc("my_credits")
    .maybeSingle<{ balance: number; locked: number; available: number }>();

  return (
    <div className="flex flex-col gap-16">
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <ProfileForm
          next={next}
          initial={{
            displayName: profile?.display_name ?? "",
            area: profile?.area ?? "",
            whatsapp: (contact as { whatsapp: string | null } | null)?.whatsapp ?? "",
          }}
        />
      </div>
      {profile ? (
        <aside aria-label="Your credits" className="on-dark h-fit panel bg-cobalt-fill p-7 text-cream lg:col-span-4 lg:col-start-9">
          <p className="font-display text-[22px] leading-[1.15]">Credits</p>
          {creditsError ? (
            <p className="mt-4 text-[15px]">Couldn&apos;t load your credits just now. Refresh to try again.</p>
          ) : (
          <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
            {(
              [
                ["Available", credits?.available ?? 0],
                ["Held", credits?.locked ?? 0],
                ["Total", credits?.balance ?? 0],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex flex-col">
                <dt className="order-2 mt-1 text-[15px]">{label}</dt>
                <dd className="order-1 font-display text-[2.6rem] leading-none font-semibold text-mustard">{value}</dd>
              </div>
            ))}
          </dl>
          )}
          <p className="mt-5 border-t border-cream/30 pt-4 text-[15px] leading-relaxed">
            Give a book: +1. Take one: −1. Borrowing holds 1 until the book is back. Your first listed book earns a starter credit.
          </p>
        </aside>
      ) : null}
    </div>
    {profile ? (
      <Suspense fallback={<p className="text-ink/70">Reading your stamps…</p>}>
        <CardHistory />
      </Suspense>
    ) : null}
    </div>
  );
}

/** Every credit movement, as stamps on the card (newest first). */
async function CardHistory() {
  const { supabase, user } = await requireUser("/me");
  const { data, error } = await supabase
    .from("credit_ledger")
    .select("id, kind, delta, locked_delta, ref_id, created_at")
    .eq("user_id", user.id)
    .order("id", { ascending: false }) // identity: insert order, unique
    .limit(41);
  if (error) return <p className="text-[15px] text-ink/70">Couldn&apos;t load your history just now.</p>;
  const all = (data ?? []) as LedgerRow[];
  if (all.length === 0) return null;
  const more = all.length > 40;
  const rows = all.slice(0, 40);

  // Titles: a starter grant points at the copy; everything else at the request.
  const copyIds = rows.filter((r) => r.kind === "starter_grant").map((r) => r.ref_id);
  const requestIds = rows.filter((r) => r.kind !== "starter_grant").map((r) => r.ref_id);
  const [copies, requests] = await Promise.all([
    copyIds.length ? supabase.from("copies").select("id, books(title)").in("id", copyIds) : Promise.resolve({ data: [] }),
    requestIds.length ? supabase.from("requests").select("id, copy:copies(books(title))").in("id", requestIds) : Promise.resolve({ data: [] }),
  ]);
  const titles = new Map<string, string>();
  for (const c of (copies.data ?? []) as unknown as { id: string; books: { title: string } | null }[]) if (c.books) titles.set(c.id, c.books.title);
  for (const r of (requests.data ?? []) as unknown as { id: string; copy: { books: { title: string } | null } | null }[])
    if (r.copy?.books) titles.set(r.id, r.copy.books.title);

  const stamps = toStamps(rows, (r) => titles.get(r.ref_id) ?? null);
  // All at least 4.5:1 on the sheet (cobalt 7.8, vermilion 5.2, muted 4.8).
  const tone = { plus: "border-cobalt text-cobalt", minus: "border-vermilion text-vermilion", held: "border-muted text-muted" } as const;

  return (
    <section aria-labelledby="history-heading" className="card p-7 text-ink">
      <h2 id="history-heading" className="font-display text-[22px] leading-[1.15]">
        Stamps on your card
      </h2>
      <ol className="mt-5 flex flex-col divide-y divide-ink/10">
        {stamps.map((s) => (
          <li key={s.id} className="flex items-center gap-4 py-3">
            <span className={`w-20 shrink-0 -rotate-3 border-2 px-2 py-1 text-center font-text text-[13px] font-bold tracking-[0.06em] ${tone[s.tone]}`}>
              {s.amount}
            </span>
            <span className="min-w-0 flex-1 text-[15px]">{s.text}</span>
            <span className="shrink-0 text-[15px] text-muted">{s.date}</span>
          </li>
        ))}
      </ol>
      {more ? <p className="mt-3 text-[15px] text-muted">Showing your 40 most recent stamps.</p> : null}
    </section>
  );
}

/** Readers you've blocked (only shown when there are any), with a way to undo it. */
async function Blocked() {
  const { supabase, user } = await requireUser("/me");
  const { data, error } = await supabase
    .from("blocks")
    .select("blocked_id, profiles!blocks_blocked_id_fkey(display_name)")
    .eq("blocker_id", user.id)
    .order("created_at", { ascending: false });
  if (error || !data || data.length === 0) return null;
  const rows = data as unknown as { blocked_id: string; profiles: { display_name: string } | null }[];
  return (
    <section className="flex max-w-[34rem] flex-col gap-4">
      <h2 className="section-title">Readers you&apos;ve blocked</h2>
      <p className="text-[15px] text-ink/80">You can&apos;t ask each other for books. They aren&apos;t told.</p>
      <ul className="flex flex-col gap-3">
        {rows.map((r) => {
          const name = r.profiles?.display_name ?? "A reader";
          return (
            <li key={r.blocked_id} className="flex items-center justify-between gap-4 card px-5 py-3">
              <span className="text-[17px]">{name}</span>
              <UnblockButton reader={r.blocked_id} name={name} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
