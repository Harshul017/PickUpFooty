"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Field } from "@/components/Field";
import { FormError } from "@/components/FormError";

/**
 * The four levels and their starting ratings come straight from the API
 * (modules/auth/service.ts). Showing the number means nobody is surprised
 * later by where they started.
 */
const LEVELS = [
  { value: "BEGINNER", label: "New to it", rating: 1000 },
  { value: "CASUAL", label: "Casual", rating: 1150 },
  { value: "INTERMEDIATE", label: "Regular", rating: 1300 },
  { value: "COMPETITIVE", label: "Competitive", rating: 1450 },
] as const;

type Level = (typeof LEVELS)[number]["value"];

export default function SignupPage() {
  const router = useRouter();
  const [level, setLevel] = useState<Level>("CASUAL");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    const data = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: data.get("name"),
        identifier: data.get("identifier"),
        password: data.get("password"),
        skillLevel: level,
      }),
    }).catch(() => null);

    if (!response?.ok) {
      const problem = (await response?.json().catch(() => ({}))) as { message?: string };
      setError(problem?.message ?? "Could not reach the server. Try again.");
      setBusy(false);
      return;
    }

    router.push("/matches");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-[26px] font-bold tracking-[-0.03em]">
          Create your account
        </h1>
        <p className="text-sm text-muted">Jaipur · free while we are getting started</p>
      </div>

      <div className="flex gap-1 rounded-[10px] bg-raised p-1">
        <Link
          href="/login"
          className="flex h-10 flex-grow items-center justify-center rounded-[7px] text-sm text-ink-soft"
        >
          Log in
        </Link>
        <span
          aria-current="page"
          className="flex h-10 flex-grow items-center justify-center rounded-[7px] bg-surface text-sm font-semibold text-ink"
        >
          Sign up
        </span>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
        <FormError message={error} />

        <Field id="name" label="Name" autoComplete="name" required placeholder="Harshul Gupta" />
        <Field
          id="identifier"
          label="Email or phone"
          autoComplete="username"
          required
          placeholder="you@example.com"
          hint="Either one works. You will log in with whichever you give."
        />
        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          placeholder="At least 8 characters"
        />

        <fieldset className="flex flex-col gap-2.5 border-0 p-0">
          <legend className="text-xs tracking-[0.04em] text-muted">WHERE DO YOU PLAY?</legend>
          <div className="grid grid-cols-2 gap-2">
            {LEVELS.map((option) => {
              const active = level === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setLevel(option.value)}
                  aria-pressed={active}
                  className={`tap flex flex-col items-center justify-center rounded-control border px-2 py-2 text-[13px] ${
                    active
                      ? "border-accent bg-accent-tint font-semibold text-accent"
                      : "border-line bg-surface text-ink"
                  }`}
                >
                  {option.label}
                  <span className={active ? "text-[11px]" : "text-[11px] text-muted"}>
                    {option.rating}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs leading-relaxed text-muted">
            Your starting rating. It moves after your first match and settles once you have
            played ten.
          </p>
        </fieldset>

        <button
          type="submit"
          disabled={busy}
          className="tap h-[52px] rounded-[10px] bg-accent text-base font-semibold text-on-accent disabled:opacity-60"
        >
          {busy ? "Creating your account\u2026" : "Create account"}
        </button>
      </form>

      <div className="flex flex-col gap-2.5">
        <p className="text-[13px] text-muted">
          Already playing?{" "}
          <Link href="/login" className="font-semibold text-accent">
            Log in instead
          </Link>
        </p>
        <p className="text-xs leading-relaxed text-muted">
          By creating an account you agree to turn up to the games you join. Cancel inside
          the hour and it counts against you.
        </p>
      </div>
    </div>
  );
}
