"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function safeCallbackUrl(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/dashboard";
  return raw;
}

export function ForgotPasswordClient({ defaultCallback }: { defaultCallback: string }) {
  const sp = useSearchParams();
  const rawQs = sp.get("callbackUrl");
  const callbackUrl = rawQs != null ? safeCallbackUrl(rawQs) : safeCallbackUrl(defaultCallback);

  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const inputClass =
    "h-11 rounded-xl border-white/15 bg-black/35 text-foreground placeholder:text-muted-foreground focus-visible:ring-primary/40";

  const loginHref = `/login?${new URLSearchParams({ callbackUrl }).toString()}`;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        setError(data.error ?? "Request failed");
        return;
      }
      setSent(true);
      setMessage(data.message ?? "If an account exists for that email, check your inbox.");
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
        <div className="space-y-2">
          <Label htmlFor="forgot-email">Email</Label>
          <Input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            className={inputClass}
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={sent}
          />
          <p className="text-[11px] leading-snug text-muted-foreground">
            We&apos;ll send a one-time link if this address has a password-based CrossLib account.
          </p>
        </div>
        {error ? (
          <p className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-200" role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-100" role="status">
            {message}
          </p>
        ) : null}
        <Button
          type="submit"
          variant="cta"
          size="lg"
          className="h-12 w-full rounded-full text-base font-semibold"
          disabled={loading || sent}
        >
          {loading ? "Sending…" : sent ? "Email sent" : "Send reset link"}
        </Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        <Link href={loginHref} className="font-semibold text-sky-200 hover:underline">
          Back to log in
        </Link>
      </p>
    </div>
  );
}
