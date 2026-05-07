import { Suspense } from "react";
import Link from "next/link";
import { MarketingBackdrop } from "@/components/auth/marketing-backdrop";
import { ResetPasswordClient } from "./reset-client";
import { ArrowLeft, Gamepad2, Lock } from "lucide-react";

export const metadata = { title: "Set new password" };

function safeCallbackUrl(raw: string | undefined | string[]): string {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v || typeof v !== "string") return "/dashboard";
  if (!v.startsWith("/") || v.startsWith("//")) return "/dashboard";
  return v;
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[]; token?: string | string[] }>;
}) {
  const sp = await searchParams;
  const callbackUrl = safeCallbackUrl(sp.callbackUrl);
  const tokenRaw = sp.token;
  const token = Array.isArray(tokenRaw) ? tokenRaw[0] : tokenRaw;
  const loginHref = `/login?${new URLSearchParams({ callbackUrl }).toString()}`;

  return (
    <div className="relative min-h-[calc(100vh-8rem)] overflow-hidden pb-16 pt-8 sm:min-h-[calc(100vh-9rem)] sm:pb-24 sm:pt-12">
      <MarketingBackdrop wordMark="New" />

      <div className="container relative z-[1] mx-auto max-w-6xl px-4">
        <Link
          href="/"
          className="group inline-flex items-center gap-3 text-sm font-medium text-muted-foreground transition-colors hover:text-sky-200"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-black/35 backdrop-blur-sm transition-colors group-hover:border-primary/35 group-hover:bg-black/45">
            <ArrowLeft className="h-4 w-4" />
          </span>
          <span className="inline-flex items-center gap-2">
            <Gamepad2 className="h-4 w-4 text-sky-400 [filter:drop-shadow(0_0_8px_hsl(199_90%_48%/0.4))]" />
            Back to CrossLib
          </span>
        </Link>

        <div className="mx-auto mt-12 max-w-md lg:mt-16">
          <div className="relative rounded-[1.75rem] border border-white/[0.12] bg-gradient-to-b from-card/90 via-card/70 to-card/50 p-[1px] shadow-[0_32px_90px_-32px_rgba(0,0,0,0.85)] backdrop-blur-xl">
            <div className="rounded-[1.65rem] border border-white/[0.08] bg-black/45 px-6 py-8 sm:px-8 sm:py-10">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-sky-50 sm:text-2xl">New password</h1>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Choose a new password for your CrossLib account.
                  </p>
                </div>
                <div className="flex shrink-0 rounded-xl border border-violet-400/30 bg-violet-500/10 p-2.5 text-violet-300">
                  <Lock className="h-6 w-6" strokeWidth={1.5} />
                </div>
              </div>

              <div className="mt-6 h-px w-full bg-gradient-to-r from-transparent via-white/15 to-transparent" />

              <div className="mt-8">
                {token ? (
                  <Suspense
                    fallback={
                      <div className="flex h-12 items-center justify-center rounded-full border border-dashed border-white/15 bg-black/25 text-sm text-muted-foreground">
                        Loading…
                      </div>
                    }
                  >
                    <ResetPasswordClient token={token} defaultCallback={callbackUrl} />
                  </Suspense>
                ) : (
                  <div className="space-y-4 text-sm text-muted-foreground">
                    <p>This link is missing a token. Request a new reset email from the forgot password page.</p>
                    <Link href={`/forgot-password?${new URLSearchParams({ callbackUrl }).toString()}`} className="font-semibold text-sky-200 hover:underline">
                      Forgot password
                    </Link>
                    {" · "}
                    <Link href={loginHref} className="font-semibold text-sky-200 hover:underline">
                      Log in
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
