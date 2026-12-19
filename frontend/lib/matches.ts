import "server-only";
import { apiFetch } from "./api";

export interface MatchListItem {
  id: string;
  status: string;
  joinMode: "OPEN" | "APPROVAL";
  playersPerSide: number;
  capacity: number;
  filled: number;
  waitlistCount: number;
  minRating: number | null;
  maxRating: number | null;
  startsAt: string;
  endsAt: string;
  venue: { id: string; name: string; address: string | null };
  pitch: { id: string; name: string };
  format: { id: string; name: string } | null;
}

export function listMatches() {
  return apiFetch<MatchListItem[]>("/matches?limit=40");
}

/** The label the card shows, e.g. "7v7". Falls back to the side size. */
export function formatLabel(match: MatchListItem): string {
  return match.format?.name ?? `${match.playersPerSide}v${match.playersPerSide}`;
}

export function placeLabel(match: MatchListItem): string {
  // "Pitch 1" on its own is meaningless; only show it when a venue has several.
  return match.pitch.name.toLowerCase().startsWith("pitch")
    ? `${match.venue.name}, ${match.pitch.name}`
    : `${match.venue.name} · ${match.pitch.name}`;
}
