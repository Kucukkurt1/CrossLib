type TransactionalEmail = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
};

/** True when server can send email (Resend or Nodemailer transport). */
export function isEmailSendingConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY || process.env.EMAIL_SERVER);
}

/**
 * Sends transactional email via Resend (RESEND_API_KEY), Nodemailer (EMAIL_SERVER), or logs in dev.
 */
export async function sendTransactionalEmail(opts: TransactionalEmail): Promise<void> {
  const from = process.env.EMAIL_FROM ?? "CrossLib <onboarding@resend.dev>";
  const resendKey = process.env.RESEND_API_KEY;

  if (resendKey) {
    const payload: Record<string, unknown> = {
      from,
      to: [opts.to],
      subject: opts.subject,
      text: opts.text,
      html: opts.html ?? opts.text,
    };
    if (opts.replyTo) payload.reply_to = opts.replyTo;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[mail] Resend error", res.status, errText);
      throw new Error("Failed to send email");
    }
    return;
  }

  const server = process.env.EMAIL_SERVER;
  if (server) {
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport(server);
    await transport.sendMail({
      from,
      to: opts.to,
      subject: opts.subject,
      text: opts.text,
      html: opts.html,
      replyTo: opts.replyTo,
    });
    return;
  }

  console.log("[mail] (no RESEND_API_KEY / EMAIL_SERVER — link only)");
  console.log(`  To: ${opts.to}`);
  console.log(`  Subject: ${opts.subject}`);
  console.log(opts.text);
}
