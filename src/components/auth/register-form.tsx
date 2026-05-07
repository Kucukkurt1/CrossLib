"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { markDashboardWelcomeTransition } from "@/lib/dashboard-welcome";

function safeCallbackUrl(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/dashboard";
  return raw;
}

export function RegisterForm({ defaultCallback }: { defaultCallback: string }) {
  const sp = useSearchParams();
  const rawQs = sp.get("callbackUrl");
  const callbackUrl = rawQs != null ? safeCallbackUrl(rawQs) : safeCallbackUrl(defaultCallback);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not create account");
        return;
      }
      const signed = await signIn("credentials", {
        username,
        password,
        callbackUrl,
        redirect: false,
      });
      if (signed?.error) {
        setError("Account created but sign-in failed. Try logging in.");
        return;
      }
      if (signed?.url) {
        markDashboardWelcomeTransition(signed.url);
        window.location.href = signed.url;
        return;
      }
      markDashboardWelcomeTransition(callbackUrl);
      window.location.href = callbackUrl;
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "h-11 rounded-xl border-white/15 bg-black/35 text-foreground placeholder:text-muted-foreground focus-visible:ring-primary/40";

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
      <div className="space-y-2">
        <Label htmlFor="reg-email">Email</Label>
        <Input
          id="reg-email"
          name="email"
          type="email"
          autoComplete="email"
          className={inputClass}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <p className="text-[11px] leading-snug text-muted-foreground">
          Used for recovery and sign-in; must be unique. Stored normalized (lowercase) to match your credential record.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="reg-username">Username</Label>
        <Input
          id="reg-username"
          name="username"
          autoComplete="username"
          className={inputClass}
          placeholder="your_player_name"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          minLength={3}
          maxLength={20}
        />
        <p className="text-[11px] leading-snug text-muted-foreground">
          Letters, numbers, <span className="whitespace-nowrap">_</span> and <span className="whitespace-nowrap">-</span>
          . Password is hashed with bcrypt; profile lives in your Supabase Postgres database.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="reg-password">Password</Label>
        <Input
          id="reg-password"
          name="password"
          type="password"
          autoComplete="new-password"
          className={inputClass}
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="reg-confirm">Confirm password</Label>
        <Input
          id="reg-confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          className={inputClass}
          placeholder="••••••••"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          required
          minLength={8}
        />
      </div>

      {error ? (
        <p className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-200" role="alert">
          {error}
        </p>
      ) : null}

      <Button
        type="submit"
        variant="cta"
        size="lg"
        className="h-12 w-full rounded-full text-base font-semibold shadow-[0_10px_40px_-10px_hsl(215_90%_45%/0.55)]"
        disabled={loading}
      >
        {loading ? "Creating account…" : "Create CrossLib account"}
      </Button>
    </form>
  );
}
