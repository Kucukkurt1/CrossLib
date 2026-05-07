import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { z } from "zod";
import { db } from "@/server/db";
import { normalizeEmail } from "@/lib/auth-register";
import { sendTransactionalEmail } from "@/lib/mail";
import {
  PASSWORD_RESET_TTL_MS,
  passwordResetIdentifier,
} from "@/lib/password-reset";

export const runtime = "nodejs";

const bodySchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

function resolvePublicOrigin(req: Request): string {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL ?? process.env.AUTH_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  return new URL(req.url).origin;
}

/** Always returns 200 with the same message (no email enumeration). */
export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.flatten().fieldErrors.email?.[0] ?? "Invalid input";
    return NextResponse.json({ error: first }, { status: 400 });
  }

  const emailNorm = normalizeEmail(parsed.data.email);
  const origin = resolvePublicOrigin(req);

  try {
    const user = await db.user.findUnique({
      where: { email: emailNorm },
      include: { credentialIdentity: true },
    });

    if (user?.credentialIdentity) {
      const token = randomBytes(32).toString("hex");
      const expires = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
      const identifier = passwordResetIdentifier(emailNorm);

      await db.verificationToken.deleteMany({ where: { identifier } });
      await db.verificationToken.create({
        data: { identifier, token, expires },
      });

      const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(token)}`;
      await sendTransactionalEmail({
        to: user.email,
        subject: "Reset your CrossLib password",
        text: `Hi,\n\nReset your password by opening this link (expires in one hour):\n\n${resetUrl}\n\nIf you didn’t request this, you can ignore this email.\n`,
        html: `<p>Hi,</p><p>Reset your password by opening this link (expires in one hour):</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you didn’t request this, you can ignore this email.</p>`,
      });
    }
  } catch (e) {
    console.error("[forgot-password]", e);
    return NextResponse.json({ error: "Could not process request" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    message:
      "If an account exists for that email, we sent password reset instructions.",
  });
}
