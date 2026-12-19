import { listMatches } from "@/lib/matches";
import { ApiError } from "@/lib/api";
import { MatchCard } from "@/components/MatchCard";

export const dynamic = "force-dynamic";

export default async function MatchesPage() {
  let matches;
  try {
    matches = await listMatches();
  } catch (error) {
    const message =
      error instanceof ApiError
        ? error.message
        : "Could not reach the API. Is the backend running on port 4000?";
    return (
      <div className="mx-auto max-w-[760px] px-5 py-7 sm:px-6">
        <h1 className="font-display text-[22px] font-bold tracking-[-0.02em]">Matches</h1>
        <p
          role="alert"
          className="mt-4 rounded-control border border-urgent-line bg-urgent-tint px-4 py-3 text-sm text-urgent-deep"
        >
          {message}
        </p>
      </div>
    );
  }

  const now = new Date();

  return (
    <div className="mx-auto max-w-[760px] px-5 py-7 sm:px-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-[22px] font-bold tracking-[-0.02em]">
          Matches in Jaipur
        </h1>
        <p className="text-sm text-muted">
          {matches.length === 0
            ? "Nothing open at the moment."
            : `${matches.length} ${matches.length === 1 ? "game" : "games"} open`}
        </p>
      </header>

      {matches.length === 0 ? (
        <div className="mt-6 rounded-card border border-dashed border-line bg-surface px-5 py-10 text-center">
          <p className="font-display text-[17px] font-semibold">No games open yet</p>
          <p className="mx-auto mt-2 max-w-[360px] text-sm leading-relaxed text-muted">
            Once somebody books a pitch and opens it up, it shows here. Seed a few with{" "}
            <code className="font-mono text-[13px]">npm run seed</code> in the backend, or
            host the first one yourself.
          </p>
        </div>
      ) : (
        <ul className="mt-5 flex list-none flex-col gap-3">
          {matches.map((match) => (
            <li key={match.id}>
              <MatchCard match={match} now={now.toISOString()} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
