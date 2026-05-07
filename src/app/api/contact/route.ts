import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthSession } from "@/server/auth";
import { db } from "@/server/db";
import { isEmailSendingConfigured, sendTransactionalEmail } from "@/lib/mail";

const CONTACT_INBOX = process.env.CONTACT_INBOX_EMAIL ?? "kucukkurtmm@gmail.com";

const schema = z.object({
  message: z.string().trim().min(1).max(8000),
});

function buildMailto(to: string, subject: string, body: string): string {
  const maxBody = 1800;
  const safeBody = body.length > maxBody ? `${body.slice(0, maxBody)}\n\n[…]` : body;
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(safeBody)}`;
}

export async function POST(req: NextRequest) {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { email: true, name: true },
  });

  const accountEmail = user?.email ?? session.user.email ?? "";
  const accountName = user?.name ?? session.user.name ?? "";
  const label = accountName || accountEmail || session.user.id;
  const subject = `[CrossLib] ${label}`;
  const text = [
    `Account email: ${accountEmail || "—"}`,
    `Profile name: ${accountName || "—"}`,
    `User id: ${session.user.id}`,
    "",
    parsed.data.message,
  ].join("\n");

  if (isEmailSendingConfigured()) {
    try {
      await sendTransactionalEmail({
        to: CONTACT_INBOX,
        subject,
        text,
        replyTo: accountEmail || undefined,
      });
      return NextResponse.json({ ok: true as const, sent: true as const });
    } catch {
      return NextResponse.json({ error: "send_failed" }, { status: 502 });
    }
  }

  const mailto = buildMailto(CONTACT_INBOX, subject, text);
  return NextResponse.json({ ok: true as const, sent: false as const, mailto });
}
