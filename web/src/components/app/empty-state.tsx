import Link from "next/link";
import { MoodPhoto } from "@/components/app/mood-photo";
import type { Photo } from "@/content/photos";

/**
 * An empty list that says what to do next: a line of explanation and one
 * action, named verb + noun. Used for first use ("nothing yet") and for
 * searches that found nothing. An optional photo sits beside the words (under
 * them on phones, so the message and its action come first), so an empty page still looks like a place for books.
 */
export function EmptyState({ children, action, secondary, photo }: { children: React.ReactNode; action?: { href: string; label: string }; secondary?: { href: string; label: string }; photo?: Photo }) {
  if (!photo) return <EmptyWords action={action} secondary={secondary}>{children}</EmptyWords>;
  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <EmptyWords action={action} secondary={secondary}>{children}</EmptyWords>
      </div>
      <MoodPhoto photo={photo} sizes="(max-width: 639px) 92vw, 256px" aspect="aspect-[3/2] sm:aspect-[4/3]" className="sm:w-[256px] sm:shrink-0" />
    </div>
  );
}

function EmptyWords({ children, action, secondary }: { children: React.ReactNode; action?: { href: string; label: string }; secondary?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-start gap-4 border border-dashed border-ink/40 px-5 py-6">
      <p className="max-w-[46ch] font-display text-[19px] leading-[1.45]">{children}</p>
      {action || secondary ? (
        <div className="flex flex-wrap items-center gap-3">
          {action ? (
            <Link href={action.href} className="btn-primary !min-h-11">
              {action.label}
            </Link>
          ) : null}
          {secondary ? (
            <Link href={secondary.href} className="btn-quiet !min-h-11">
              {secondary.label}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
