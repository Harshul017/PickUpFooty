import { NextResponse } from "next/server";
import { writeSession, type TokenPair } from "@/lib/session";
import { callUpstream } from "@/lib/upstream";

interface LoginBody {
  identifier?: unknown;
  password?: unknown;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as LoginBody;
  const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!identifier || !password) {
    return NextResponse.json(
      { message: "Enter your email or phone and your password." },
      { status: 400 },
    );
  }

  const result = await callUpstream("/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identifier, password }),
  });

  if (!result.ok) {
    // A reachable API that refused the credentials gets one deliberately vague
    // message, so the form cannot be used to discover who has an account.
    if (result.unreachable) {
      return NextResponse.json({ message: result.body.message }, { status: 502 });
    }
    return NextResponse.json(
      { message: "That email or password did not match." },
      { status: 401 },
    );
  }

  await writeSession(result.body as unknown as TokenPair);
  return NextResponse.json({ ok: true });
}
