/** Everything is shown in the city's own time, not the viewer's. */
export const TIME_ZONE = "Asia/Kolkata";

const dayFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
});

const clockFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** Calendar day in TIME_ZONE, as YYYY-MM-DD, so two dates can be compared. */
function dayKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function dayLabel(date: Date, now: Date = new Date()): string {
  const target = dayKey(date);
  if (target === dayKey(now)) return "Today";
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  if (target === dayKey(tomorrow)) return "Tomorrow";
  return dayFormatter.format(date);
}

export function clockLabel(date: Date): string {
  return clockFormatter.format(date).toUpperCase().replace(/\s+/, " ");
}

export function durationMinutes(startsAt: Date, endsAt: Date): number {
  return Math.round((endsAt.getTime() - startsAt.getTime()) / 60000);
}

/** "Today 7:00 PM · 60 min" */
export function whenLabel(startsAt: Date, endsAt: Date, now?: Date): string {
  return `${dayLabel(startsAt, now)} ${clockLabel(startsAt)} · ${durationMinutes(startsAt, endsAt)} min`;
}
