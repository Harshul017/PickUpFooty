type LogoProps = {
  /** Rendered size in px. The mark is drawn on a 48-unit grid, so any size stays sharp. */
  size?: number;
  className?: string;
};

/**
 * The mark: mown stripes, a halfway line, and four players with one slot
 * still open. Colours come from the theme tokens, so it inverts with the app.
 */
export function LogoMark({ size = 26, className }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
    >
      <rect width="48" height="48" rx="11" fill="var(--accent)" />
      <rect x="4" y="0" width="8" height="48" fill="var(--on-accent)" opacity="0.14" />
      <rect x="20" y="0" width="8" height="48" fill="var(--on-accent)" opacity="0.14" />
      <rect x="36" y="0" width="8" height="48" fill="var(--on-accent)" opacity="0.14" />
      <path d="M4 24h40" stroke="var(--on-accent)" strokeWidth="2.2" opacity="0.6" />
      <circle cx="24" cy="12.5" r="4.8" fill="var(--on-accent)" />
      <circle cx="12.5" cy="24" r="4.8" fill="var(--on-accent)" />
      <circle cx="35.5" cy="24" r="4.8" fill="var(--on-accent)" />
      <circle cx="24" cy="35.5" r="4.3" fill="none" stroke="var(--on-accent)" strokeWidth="2.6" />
    </svg>
  );
}

export function Wordmark({ size = 26, className }: LogoProps) {
  return (
    <span className={`flex items-center gap-[9px] ${className ?? ""}`}>
      <LogoMark size={size} />
      <span className="font-display font-bold tracking-[-0.02em] text-[20px] text-ink">
        PickupFooty
      </span>
    </span>
  );
}
