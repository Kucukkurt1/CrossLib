import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { db } from "@/server/db";
import { parseEmailNormFromPasswordResetIdentifier } from "@/lib/password-reset";

export const runtime = "nodejs";

const BCRYPT_ROUNDS = 12;

const bodySchema = z.object({
  token: z.string().min(1, "Reset link is invalid or expired"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128, "Password is too long"),
});

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    const first =
      parsed.error.flatten().fieldErrors.token?.[0] ??
      parsed.error.flatten().fieldErrors.password?.[0] ??
      "Invalid input";
    return NextResponse.json({ error: first }, { status: 400 });
  }

  const { token, password } = parsed.data;
  const row = await db.verificationToken.findUnique({ where: { token } });
  if (!row || row.expires.getTime() < Date.now()) {
    return NextResponse.json({ error: "This reset link is invalid or has expired" }, { status: 400 });
  }

  const emailNorm = parseEmailNormFromPasswordResetIdentifier(row.identifier);
  if (!emailNorm) {
    return NextResponse.json({ error: "This reset link is invalid or has expired" }, { status: 400 });
  }

  const user = await db.user.findUnique({
    where: { email: emailNorm },
    include: { credentialIdentity: true },
  });
  if (!user?.credentialIdentity) {
    await db.verificationToken.delete({ where: { token } }).catch(() => undefined);
    return NextResponse.json({ error: "This reset link is invalid or has expired" }, { status: 400 });
  }

  const passwordHash = await hash(password, BCRYPT_ROUNDS);

  try {
    await db.$transaction([
      db.credentialIdentity.update({
        where: { userId: user.id },
        data: { passwordHash },
      }),
      db.verificationToken.delete({ where: { token } }),
    ]);
  } catch (e) {
    console.error("[reset-password]", e);
    return NextResponse.json({ error: "Could not update password" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
