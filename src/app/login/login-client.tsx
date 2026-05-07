"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle } from "lucide-react";
import { markDashboardWelcomeTransition } from "@/lib/dashboard-welcome";

function safeCallbackUrl(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/dashboard";
  return raw;
}

function GoogleGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function LoginClient({
  defaultCallback,
  googleEnabled,
}: {
  defaultCallback: string;
  googleEnabled: boolean;
}) {
  const sp = useSearchParams();
  const rawQs = sp.get("callbackUrl");
  const callbackUrl = rawQs != null ? safeCallbackUrl(rawQs) : safeCallbackUrl(defaultCallback);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const inputClass =
    "h-11 rounded-xl border-white/15 bg-black/35 text-foreground placeholder:text-muted-foreground focus-visible:ring-primary/40";

  async function onCredentials(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        username,
        password,
        callbackUrl,
        redirect: false,
      });
      if (res?.error) {
        setError("Wrong username, email, or password");
        return;
      }
      if (res?.url) {
        markDashboardWelcomeTransition(res.url);
        window.location.href = res.url;
        return;
      }
      markDashboardWelcomeTransition(callbackUrl);
      window.location.href = callbackUrl;
    } catch {
      setError("Sign-in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form className="flex flex-col gap-4" onSubmit={(e) => void onCredentials(e)}>
        <div className="space-y-2">
          <Label htmlFor="login-username">Username or email</Label>
          <Input
            id="login-username"
            name="username"
            autoComplete="username"
            className={inputClass}
            placeholder="your_player_name or you@example.com"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="login-password">Password</Label>
            <Link
              href={`/forgot-password?${new URLSearchParams({ callbackUrl }).toString()}`}
              className="text-[11px] font-medium text-sky-300/90 underline-offset-2 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            className={inputClass}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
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
          className="h-12 w-full rounded-full text-base font-semibold"
          disabled={loading}
        >
          {loading ? "Signing in…" : "Log in with password"}
        </Button>
      </form>

      {googleEnabled ? (
        <>
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">or</span>
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
          </div>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-12 w-full gap-3 rounded-full border-white/18 bg-black/30"
            onClick={() => void signIn("google", { callbackUrl })}
          >
            <GoogleGlyph className="h-[22px] w-[22px] shrink-0" />
            Continue with Google
          </Button>
        </>
      ) : (
        <div className="flex gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] p-4 text-sm text-amber-100/95 backdrop-blur-sm">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <p className="leading-relaxed">
            <span className="font-semibold text-amber-50">Google OAuth not set.</span> Use your CrossLib username and
            password, or add <code className="rounded bg-black/30 px-1 text-[11px]">AUTH_GOOGLE_*</code> to{" "}
            <span className="whitespace-nowrap">.env</span>.
          </p>
        </div>
      )}
    </div>
  );
}
