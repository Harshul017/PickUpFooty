import Link from "next/link";
import { LogoMark } from "@/components/Logo";
import { Pitch } from "@/components/Pitch";
import { HeroDevices } from "@/components/HeroDevices";

const STEPS = [
  {
    n: "1",
    title: "Find a game",
    body: "Browse what is open near you tonight, filtered by size, venue and the ratings the organizer will accept. Requests close ninety minutes before kickoff, so nobody is still chasing players in the car park.",
  },
  {
    n: "2",
    title: "Take a spot, or a place in the queue",
    body: "If there is room you are in. If it is full you join the waitlist, and when somebody drops out the spot comes straight to you with ten minutes to confirm it.",
  },
  {
    n: "3",
    title: "Play, then get rated",
    body: "The organizer posts the score and who scored. Ratings move, the weekly table updates, and anyone who disagrees with a result has a day to say so.",
  },
];

const GUARANTEES = [
  {
    title: "A pitch is never booked twice",
    body: "Two organizers can tap create at the same second for the same turf and the same hour. One of them gets a clear error instead of a clash nobody notices until Saturday.",
    note: "Exclusion constraint on (pitch, time range)",
  },
  {
    title: "You cannot be in two games at once",
    body: "Joining a match that overlaps one you are already in is refused the moment you tap join, not found later by a report.",
    note: "The same constraint, applied per player",
  },
  {
    title: "The fifteenth player never gets in",
    body: "Fourteen spots means fourteen. Taking a spot is one conditional update, so a rush on a popular game cannot oversell it.",
    note: "UPDATE ... WHERE filled < capacity",
  },
  {
    title: "A freed spot is held, not lost",
    body: "When someone drops out the spot goes to the first person waiting and is held for ten minutes. It is never quietly given to whoever refreshes fastest.",
    note: "An OFFERED state with the expiry kept in the database",
  },
];

const STANDINGS = [
  { rank: "1", name: "Imran Qureshi", move: "—", rating: "1588", you: false },
  { rank: "2", name: "Rahul Sharma", move: "+3", rating: "1551", you: false },
  { rank: "3", name: "Devansh Gupta", move: "\u22121", rating: "1544", you: false },
  { rank: "4", name: "Aman Khatri", move: "+1", rating: "1502", you: false },
  { rank: "5", name: "Nikhil Jain", move: "\u22122", rating: "1487", you: false },
  { rank: "11", name: "You", move: "+2", rating: "1412", you: true },
];

function moveClass(move: string) {
  if (move.startsWith("+")) return "text-accent";
  if (move.startsWith("\u2212")) return "text-urgent";
  return "text-muted";
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <LogoMark size={28} />
            <span className="font-display text-[19px] font-bold tracking-[-0.02em]">
              PickupFooty
            </span>
          </Link>
          <nav className="flex flex-wrap items-center gap-5 sm:gap-[22px]">
            <a href="#how" className="hidden text-sm text-ink-soft hover:text-ink sm:block">
              How it works
            </a>
            <a href="#fair" className="hidden text-sm text-ink-soft hover:text-ink sm:block">
              Fair play
            </a>
            <a href="#rating" className="hidden text-sm text-ink-soft hover:text-ink sm:block">
              Ratings
            </a>
            <Link href="/login" className="text-sm font-semibold text-ink">
              Log in
            </Link>
            <Link
              href="/signup"
              className="flex items-center rounded-control bg-accent px-[18px] py-2.5 text-sm font-semibold text-on-accent"
            >
              Sign up free
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-10 px-5 py-14 sm:px-6 lg:gap-12 lg:py-[72px]">
        <div className="flex min-w-0 flex-[999_1_380px] flex-col gap-5">
          <span className="font-display text-xs font-semibold tracking-[0.1em] text-accent">
            PICKUP FOOTBALL IN JAIPUR
          </span>
          <h1 className="font-display text-[38px] leading-[1.05] font-bold tracking-[-0.035em] sm:text-[46px] lg:text-[54px]">
            Find a game tonight.
            <br />
            Show up to a full team.
          </h1>
          <p className="max-w-[520px] text-[17px] leading-relaxed text-ink-soft sm:text-[19px]">
            Open games at turfs near you, a lineup everyone can see before kickoff, and a
            rating that moves on what actually happened. Instead of a WhatsApp group of
            sixty people where nobody knows who is coming.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="tap flex items-center rounded-[10px] bg-accent px-6 text-base font-semibold text-on-accent"
            >
              Create an account
            </Link>
            <Link
              href="/login"
              className="tap flex items-center rounded-[10px] border border-line bg-surface px-6 text-base font-semibold text-ink"
            >
              Log in
            </Link>
          </div>
          <p className="text-sm text-muted">
            68 players · 4 venues · 12 games open this week
            <br />
            Runs in your browser, on a phone or a laptop. Nothing to install.
          </p>
        </div>

        <div className="flex min-w-0 flex-[1_1_400px] justify-center">
          <HeroDevices />
        </div>
      </section>

      <section id="how" className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-8 px-5 py-14 sm:px-6 lg:py-16">
          <h2 className="font-display text-[28px] font-bold tracking-[-0.03em] lg:text-[34px]">
            Three steps, and you are on a pitch
          </h2>
          <ol className="grid list-none gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((step) => (
              <li key={step.n} className="flex flex-col gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-tint font-display text-[15px] font-bold text-accent">
                  {step.n}
                </span>
                <h3 className="mt-1 font-display text-[19px] font-semibold tracking-[-0.01em]">
                  {step.title}
                </h3>
                <p className="text-[15px] leading-relaxed text-ink-soft">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="fair" className="border-t border-line">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-8 px-5 py-14 sm:px-6 lg:py-16">
          <div className="flex max-w-[640px] flex-col gap-3.5">
            <h2 className="font-display text-[28px] font-bold tracking-[-0.03em] lg:text-[34px]">
              The rules hold, even when everyone taps at once
            </h2>
            <p className="text-[17px] leading-relaxed text-ink-soft">
              Four things are guaranteed by the database itself, not by code that a future
              change could slip past. If a rule is broken, the write is refused — there is
              no cleanup job patching things up afterwards.
            </p>
          </div>
          <ul className="grid list-none gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {GUARANTEES.map((item) => (
              <li
                key={item.title}
                className="flex flex-col gap-2.5 rounded-xl border border-line bg-surface p-5"
              >
                <h3 className="font-display text-[17px] font-semibold tracking-[-0.01em]">
                  {item.title}
                </h3>
                <p className="flex-grow text-sm leading-relaxed text-ink-soft">{item.body}</p>
                <p className="mt-1.5 border-t border-line-soft pt-3 font-mono text-[11px] leading-relaxed text-muted">
                  {item.note}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-10 px-5 py-14 sm:px-6 lg:gap-12 lg:py-16">
          <div className="flex min-w-0 flex-[1_1_320px] justify-center">
            <div className="w-full max-w-[360px]">
              <Pitch />
            </div>
          </div>
          <div className="flex min-w-0 flex-[999_1_400px] flex-col gap-4">
            <h2 className="font-display text-[28px] font-bold tracking-[-0.03em] lg:text-[34px]">
              Everyone knows where they are playing
            </h2>
            <p className="text-[17px] leading-relaxed text-ink-soft">
              Pick 5v5, 7v7, 11v11 or set your own size, choose a formation, and the lineup
              fills up on a pitch everybody can see. The organizer can place people, or
              players claim the slot they want. One player per slot — the database makes
              sure of it.
            </p>
            <p className="text-[17px] leading-relaxed text-ink-soft">
              Empty slots are obvious at a glance, which is the whole point: you know before
              you leave the house whether you are playing in goal.
            </p>
          </div>
        </div>
      </section>

      <section id="rating" className="border-t border-line">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-10 px-5 py-14 sm:px-6 lg:gap-12 lg:py-16">
          <div className="flex min-w-0 flex-[999_1_400px] flex-col gap-4">
            <h2 className="font-display text-[28px] font-bold tracking-[-0.03em] lg:text-[34px]">
              A rating you can argue with
            </h2>
            <p className="text-[17px] leading-relaxed text-ink-soft">
              You set your own rating when you sign up. After that it moves on the result,
              how strong the other side was, your goals and your clean sheets — and it
              settles down once you have ten matches behind you.
            </p>
            <p className="text-[17px] leading-relaxed text-ink-soft">
              Every change is itemised, so you can see exactly where the eighteen points
              came from. The weekly table ranks anyone with three matches in the last thirty
              days, and shows how far you moved since last week.
            </p>
          </div>
          <div className="flex min-w-0 flex-[1_1_320px] justify-center">
            <div className="w-full max-w-[360px] rounded-xl border border-line bg-surface p-5">
              <h3 className="font-display text-[15px] font-semibold">This week&rsquo;s table</h3>
              <table className="mt-3.5 w-full border-separate border-spacing-y-0.5 text-left">
                <caption className="sr-only">
                  Weekly standings, top five players and your position
                </caption>
                <thead className="sr-only">
                  <tr>
                    <th scope="col">Rank</th>
                    <th scope="col">Player</th>
                    <th scope="col">Places moved</th>
                    <th scope="col">Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {STANDINGS.map((row) => (
                    <tr key={row.rank} className={row.you ? "bg-accent-tint" : undefined}>
                      <td className="rounded-l-control px-2.5 py-2 text-[13px] font-semibold tabular-nums text-muted">
                        {row.rank}
                      </td>
                      <td className="px-1 py-2 text-[13px] font-semibold">{row.name}</td>
                      <td className={`px-1 py-2 text-right text-xs tabular-nums ${moveClass(row.move)}`}>
                        {row.move}
                      </td>
                      <td className="rounded-r-control px-2.5 py-2 text-right text-[13px] tabular-nums">
                        {row.rating}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-8 px-5 py-12 sm:px-6">
          <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-3">
            <h2 className="font-display text-[24px] font-bold tracking-[-0.025em] lg:text-[28px]">
              Dropping out an hour before costs you
            </h2>
            <p className="text-base leading-relaxed text-ink-soft">
              Leave before the cutoff and nothing happens. After it, the ladder starts — and
              you are told which rung you are on before you confirm, not after.
            </p>
          </div>
          <ol className="flex min-w-0 flex-[1_1_380px] list-none flex-wrap gap-2.5">
            <li className="flex-[1_1_110px] rounded-card border border-line bg-paper p-3.5">
              <p className="font-display text-sm font-semibold">1st</p>
              <p className="mt-1 text-sm text-ink-soft">Warning</p>
            </li>
            <li className="flex-[1_1_110px] rounded-card border border-line bg-paper p-3.5">
              <p className="font-display text-sm font-semibold">2nd</p>
              <p className="mt-1 text-sm text-ink-soft">Demerit point</p>
            </li>
            <li className="flex-[1_1_110px] rounded-card border border-urgent-line bg-urgent-tint p-3.5">
              <p className="font-display text-sm font-semibold text-urgent-deep">3rd</p>
              <p className="mt-1 text-sm text-urgent-deep">7-day ban</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="bg-[#111413]">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-8 px-5 py-16 sm:px-6 lg:py-[76px]">
          <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-3.5">
            <h2 className="font-display text-[32px] leading-[1.1] font-bold tracking-[-0.03em] text-[#ECEFEC] lg:text-[40px]">
              Get a game this week.
            </h2>
            <p className="max-w-[460px] text-[17px] leading-relaxed text-[#99A29C]">
              Free while we are getting started in Jaipur. Sign up with an email, set your
              starting rating, and join a game tonight.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="tap flex items-center rounded-[10px] bg-[#4BA882] px-6 text-base font-semibold text-[#0C1210]"
            >
              Create an account
            </Link>
            <Link
              href="/login"
              className="tap flex items-center rounded-[10px] border border-[#3A413D] px-6 text-base font-semibold text-[#ECEFEC]"
            >
              Log in
            </Link>
          </div>
        </div>
      </section>

      <footer className="bg-[#0C0F0E]">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4 border-t border-[#1E2422] px-5 py-8 sm:px-6">
          <p className="font-display text-[15px] font-bold text-[#ECEFEC]">PickupFooty</p>
          <nav className="flex flex-wrap gap-5">
            <a href="#how" className="text-sm text-[#99A29C]">How it works</a>
            <a href="#fair" className="text-sm text-[#99A29C]">Fair play</a>
            <a href="#rating" className="text-sm text-[#99A29C]">Ratings</a>
            <a
              href="https://github.com/Harshul017/PickUpFooty"
              className="text-sm text-[#99A29C]"
            >
              Source on GitHub
            </a>
          </nav>
          <p className="text-[13px] text-[#717A75]">Jaipur · built by Harshul Gupta</p>
        </div>
      </footer>
    </div>
  );
}
