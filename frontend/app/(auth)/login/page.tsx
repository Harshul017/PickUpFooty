"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Field } from "@/components/Field";
import { FormError } from "@/components/FormError";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Only ever follow an in-app path, so ?next= cannot bounce to another site.
  const requested = params.get("next");
  const next = requested && requested.startsWith("/") && !requested.startsWith("//")
    ? requested
    : "/matches";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    const data = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        identifier: data.get("identifier"),
        password: data.get("password"),
      }),
    }).catch(() => null);

    if (!response?.ok) {
      const problem = (await response?.json().catch(() => ({}))) as { message?: string };
      setError(problem?.message ?? "Could not reach the server. Try again.");
      setBusy(false);
      return;
    }

    router.push(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
      <FormError message={error} />
      <Field
        id="identifier"
        label="Email or phone"
        autoComplete="username"
        required
        placeholder="you@example.com"
      />
      <Field
        id="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        placeholder="Your password"
      />
      <button
        type="submit"
        disabled={busy}
        className="tap h-[52px] rounded-[10px] bg-accent text-base font-semibold text-on-accent disabled:opacity-60"
      >
        {busy ? "Logging you in\u2026" : "Log in"}
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-[26px] font-bold tracking-[-0.03em]">
          Welcome back
        </h1>
        <p className="text-sm text-muted">Log in to see tonight&rsquo;s games.</p>
      </div>

      <div className="flex gap-1 rounded-[10px] bg-raised p-1">
        <span
          aria-current="page"
          className="flex h-10 flex-grow items-center justify-center rounded-[7px] bg-surface text-sm font-semibold text-ink"
        >
          Log in
        </span>
        <Link
          href="/signup"
          className="flex h-10 flex-grow items-center justify-center rounded-[7px] text-sm text-ink-soft"
        >
          Sign up
        </Link>
      </div>

      <Suspense fallback={<div className="h-[260px]" />}>
        <LoginForm />
      </Suspense>

      <p className="text-[13px] text-muted">
        New here?{" "}
        <Link href="/signup" className="font-semibold text-accent">
          Create an account
        </Link>
      </p>
    </div>
  );
}
