"use client";

import { useEffect, useState } from "react";
import { readTheme, setTheme, type Theme } from "@/lib/theme";

export function ThemeToggle({ className }: { className?: string }) {
  // Starts as null so the markup matches the server render; the real value
  // lands after mount, which avoids a hydration mismatch.
  const [theme, setThemeState] = useState<Theme | null>(null);

  useEffect(() => {
    setThemeState(readTheme());
  }, []);

  function choose(next: Theme) {
    setTheme(next);
    setThemeState(next);
  }

  return (
    <div
      className={`flex gap-1 rounded-full bg-raised p-1 ${className ?? ""}`}
      role="group"
      aria-label="Colour theme"
    >
      {((["light", "dark"] as const)).map((option) => {
        const active = theme === option;
        return (
          <button
            key={option}
            type="button"
            onClick={() => choose(option)}
            aria-pressed={active}
            className={
              active
                ? "rounded-full bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink"
                : "rounded-full px-3.5 py-1.5 text-xs text-ink-soft"
            }
          >
            {option === "light" ? "Light" : "Dark"}
          </button>
        );
      })}
    </div>
  );
}
