import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { db } from "@/server/db";
import { normalizeEmail, normalizeUsername, registerBodySchema } from "@/lib/auth-register";

export const runtime = "nodejs";

const BCRYPT_ROUNDS = 12;

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = registerBodySchema.safeParse(json);
  if (!parsed.success) {
    const msg = parsed.error.flatten().fieldErrors;
    const first = Object.values(msg)[0]?.[0] ?? "Invalid input";
    return NextResponse.json({ error: first }, { status: 400 });
  }

  const { username, password, email } = parsed.data;
  const usernameNorm = normalizeUsername(username);
  const emailNorm = normalizeEmail(email);
  if (usernameNorm.length < 3) {
    return NextResponse.json({ error: "Username must be at least 3 characters" }, { status: 400 });
  }

  const existingEmail = await db.user.findUnique({ where: { email: emailNorm } });
  if (existingEmail) {
    return NextResponse.json(
      { error: "An account with this email already exists. Try logging in or use a different email." },
      { status: 409 }
    );
  }

  const existingUser = await db.credentialIdentity.findUnique({ where: { usernameNorm } });
  if (existingUser) {
    return NextResponse.json({ error: "That username is already taken" }, { status: 409 });
  }

  const passwordHash = await hash(password, BCRYPT_ROUNDS);

  try {
    const user = await db.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          name: username.trim(),
          email: emailNorm,
        },
      });
      await tx.credentialIdentity.create({
        data: {
          userId: u.id,
          usernameNorm,
          emailNorm,
          passwordHash,
        },
      });
      return u;
    });

    return NextResponse.json({ ok: true, userId: user.id }, { status: 201 });
  } catch (e) {
    console.error("[register]", e);
    return NextResponse.json({ error: "Could not create account" }, { status: 500 });
  }
}
