export type PitchSlot = {
  /** Two or three letters shown in the chip. */
  initials: string;
  /** Percentage positions across and down the pitch, e.g. "50%". */
  left: string;
  top: string;
  team: "home" | "away";
  /** An unfilled slot: drawn as a dashed outline rather than a solid chip. */
  open?: boolean;
};

/**
 * A 2-3-1 seven-a-side lineup, both teams on one pitch. The away side is
 * mirrored into the top half. Used on the landing page and the match screen.
 */
export const DEMO_LINEUP: PitchSlot[] = [
  { initials: "DG", left: "50%", top: "7%", team: "away" },
  { initials: "SM", left: "28%", top: "19%", team: "away" },
  { initials: "HK", left: "72%", top: "19%", team: "away" },
  { initials: "AR", left: "20%", top: "33%", team: "away" },
  { initials: "TJ", left: "50%", top: "29%", team: "away" },
  { initials: "BC", left: "80%", top: "33%", team: "away" },
  { initials: "KV", left: "42%", top: "44%", team: "away" },
  { initials: "YOU", left: "58%", top: "56%", team: "home" },
  { initials: "NJ", left: "20%", top: "67%", team: "home" },
  { initials: "PM", left: "50%", top: "71%", team: "home" },
  { initials: "RM", left: "80%", top: "67%", team: "home", open: true },
  { initials: "AK", left: "28%", top: "81%", team: "home" },
  { initials: "VT", left: "72%", top: "81%", team: "home" },
  { initials: "RS", left: "50%", top: "93%", team: "home" },
];

function chipClass(slot: PitchSlot) {
  if (slot.open) {
    return "border-2 border-dashed border-urgent bg-urgent-tint text-urgent text-[10px]";
  }
  if (slot.team === "home") {
    return "border-[1.5px] border-accent-strong bg-accent text-on-accent text-xs";
  }
  return "border-[1.5px] border-chip-away-line bg-chip-away text-chip-away-ink text-xs";
}

export function Pitch({
  slots = DEMO_LINEUP,
  className,
}: {
  slots?: PitchSlot[];
  className?: string;
}) {
  return (
    <div
      className={`relative aspect-[350/330] w-full overflow-hidden rounded-lg bg-pitch ${className ?? ""}`}
    >
      <svg
        viewBox="0 0 350 330"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
        preserveAspectRatio="none"
      >
        <g fill="none" stroke="var(--pitch-line)" strokeWidth="1.5" opacity="0.85">
          <rect x="10" y="8" width="330" height="314" />
          <line x1="10" y1="165" x2="340" y2="165" />
          <circle cx="175" cy="165" r="42" />
          <rect x="92" y="8" width="166" height="54" />
          <rect x="131" y="8" width="88" height="24" />
          <rect x="92" y="268" width="166" height="54" />
          <rect x="131" y="298" width="88" height="24" />
        </g>
      </svg>

      <ul className="absolute inset-0 list-none">
        {slots.map((slot) => (
          <li
            key={`${slot.team}-${slot.initials}-${slot.left}-${slot.top}`}
            className="absolute"
            style={{ left: slot.left, top: slot.top, transform: "translate(-50%, -50%)" }}
          >
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full font-semibold ${chipClass(slot)}`}
            >
              {slot.initials}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
