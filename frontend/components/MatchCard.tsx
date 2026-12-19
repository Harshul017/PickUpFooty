"use client";

import { useState, useTransition } from "react";
import { joinMatch } from "@/app/(app)/matches/actions";
import { formatLabel, placeLabel, type MatchListItem } from "@/lib/matches";
import { whenLabel } from "@/lib/format";

function ratingNote(match: MatchListItem): string | null {
  const { minRating: min, maxRating: max } = match;
  if (min && max) return `${min}\u2013${max}`;
  if (min) return `${min}+`;
  if (max) return `up to ${max}`;
  return null;
}

export function MatchCard({ match, now }: { match: MatchListItem; now: string }) {
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(null);

  const spotsLeft = Math.max(0, match.capacity - match.filled);
  const isFull = spotsLeft === 0;
  const needsApproval = match.joinMode === "APPROVAL";
  const rating = ratingNote(match);

  // One button, three jobs — the API decides what actually happens, this is
  // only the honest label for what you are about to do.
  const action = isFull ? "Join waitlist" : needsApproval ? "Request" : "Join";

  function onClick() {
    setNotice(null);
    startTransition(async () => {
      setNotice(await joinMatch(match.id));
    });
  }

  return (
    <article className="flex flex-col gap-2.5 rounded-card border border-line bg-surface px-4 py-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-badge bg-accent-tint px-1.5 py-0.5 font-display text-[11px] font-semibold tracking-[0.06em] text-accent">
          {formatLabel(match)}
        </span>
        <span className="text-xs text-muted">
          {needsApproval ? "Organizer approves" : "Open to all"}
          {rating ? ` · ${rating}` : ""}
        </span>
      </div>

      <div className="flex flex-col gap-0.5">
        <h2 className="text-base font-semibold">{placeLabel(match)}</h2>
        <p className="text-[13px] text-muted">
          {whenLabel(new Date(match.startsAt), new Date(match.endsAt), new Date(now))}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[13px] tabular-nums">
          {match.filled} of {match.capacity}
          {isFull ? (
            <span className="text-muted">
              {match.waitlistCount > 0 ? ` · ${match.waitlistCount} waiting` : " · full"}
            </span>
          ) : (
            <span className="font-semibold text-accent">
              {" "}
              · {spotsLeft} {spotsLeft === 1 ? "spot" : "spots"} left
            </span>
          )}
        </span>

        <button
          type="button"
          onClick={onClick}
          disabled={pending}
          className={
            isFull
              ? "tap rounded-control border border-accent px-4 text-sm font-semibold text-accent disabled:opacity-60"
              : "tap rounded-control bg-accent px-5 text-sm font-semibold text-on-accent disabled:opacity-60"
          }
        >
          {pending ? "\u2026" : action}
        </button>
      </div>

      {notice ? (
        <p
          role="status"
          className={
            notice.ok
              ? "rounded-control bg-accent-tint px-3 py-2 text-[13px] text-accent"
              : "rounded-control border border-urgent-line bg-urgent-tint px-3 py-2 text-[13px] text-urgent-deep"
          }
        >
          {notice.message}
        </p>
      ) : null}
    </article>
  );
}
