"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  {
    href: "/matches",
    label: "Matches",
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
      </>
    ),
  },
  {
    href: "/leaderboard",
    label: "Leaderboard",
    icon: <path d="M5 20V10M12 20V5M19 20v-7" />,
  },
  {
    href: "/profile",
    label: "Profile",
    icon: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 20c0-3.5 3.1-5.5 7-5.5s7 2 7 5.5" />
      </>
    ),
  },
];

export function AppNav({
  variant = "list",
  className,
}: {
  variant?: "list" | "bar";
  className?: string;
}) {
  const pathname = usePathname();

  if (variant === "bar") {
    return (
      <nav className={`flex justify-between px-5 pt-2.5 pb-4 ${className ?? ""}`}>
        {LINKS.map((link) => {
          const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`tap flex flex-grow flex-col items-center justify-center gap-1 ${
                active ? "text-accent" : "text-muted"
              }`}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                {link.icon}
              </svg>
              <span className={active ? "text-[11px] font-semibold" : "text-[11px]"}>
                {link.label}
              </span>
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className={`flex-col gap-0.5 ${className ?? ""}`}>
      {LINKS.map((link) => {
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`tap flex items-center gap-2.5 rounded-control px-3 text-sm ${
              active ? "bg-accent-tint font-semibold text-accent" : "text-ink-soft"
            }`}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              {link.icon}
            </svg>
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
