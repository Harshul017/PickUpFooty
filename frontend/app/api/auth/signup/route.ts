import { NextResponse } from "next/server";
import { writeSession, type TokenPair } from "@/lib/session";
import { callUpstream } from "@/lib/upstream";

const SKILL_LEVELS = ["BEGINNER", "CASUAL", "INTERMEDIATE", "COMPETITIVE"] as const;
type SkillLevel = (typeof SKILL_LEVELS)[number];

interface SignupBody {
  name?: unknown;
  identifier?: unknown;
  password?: unknown;
  skillLevel?: unknown;
}

/** An identifier containing "@" is an email, anything else a phone number. */
function splitIdentifier(identifier: string) {
  return identifier.includes("@") ? { email: identifier } : { phone: identifier };
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as SignupBody;

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const skillLevel = body.skillLevel as SkillLevel;

  if (!name) return NextResponse.json({ message: "Add your name." }, { status: 400 });
  if (!identifier)
    return NextResponse.json({ message: "Add an email or a phone number." }, { status: 400 });
  if (password.length < 8)
    return NextResponse.json({ message: "Use at least 8 characters." }, { status: 400 });
  if (!SKILL_LEVELS.includes(skillLevel))
    return NextResponse.json({ message: "Pick where you play." }, { status: 400 });

  const result = await callUpstream("/api/v1/auth/signup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, password, skillLevel, ...splitIdentifier(identifier) }),
  });

  if (!result.ok) {
    const message =
      result.status === 409
        ? "That email or phone is already registered. Try logging in."
        : ((result.body.message as string | undefined) ?? "Could not create the account.");
    return NextResponse.json({ message }, { status: result.status });
  }

  await writeSession(result.body as unknown as TokenPair);
  return NextResponse.json({ ok: true }, { status: 201 });
}
