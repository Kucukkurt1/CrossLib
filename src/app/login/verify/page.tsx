import Link from "next/link";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarketingBackdrop } from "@/components/auth/marketing-backdrop";
import { ArrowLeft, Gamepad2 } from "lucide-react";

export const metadata = { title: "Check your email" };

export default function VerifyPage() {
  return (
    <div className="relative min-h-[calc(100vh-8rem)] overflow-hidden pb-16 pt-8 sm:pb-20 sm:pt-12">
      <MarketingBackdrop wordMark="Mail" />

      <div className="container relative z-[1] mx-auto max-w-6xl px-4">
        <Link
          href="/login"
          className="group inline-flex items-center gap-3 text-sm font-medium text-muted-foreground transition-colors hover:text-sky-200"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-black/35 backdrop-blur-sm transition-colors group-hover:border-primary/35">
            <ArrowLeft className="h-4 w-4" />
          </span>
          <span className="inline-flex items-center gap-2">
            <Gamepad2 className="h-4 w-4 text-sky-400" />
            Back to sign in
          </span>
        </Link>

        <div className="mx-auto mt-14 max-w-lg">
          <div className="rounded-[1.75rem] border border-white/[0.12] bg-gradient-to-b from-card/90 via-card/65 to-card/45 p-[1px] shadow-[0_32px_90px_-32px_rgba(0,0,0,0.85)] backdrop-blur-xl">
            <div className="rounded-[1.65rem] border border-white/[0.08] bg-black/45 px-6 py-10 text-center sm:px-10 sm:py-12">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/18 to-primary/5 shadow-[0_0_40px_-12px_hsl(215_90%_50%/0.45)]">
                <Mail className="h-10 w-10 text-sky-300" strokeWidth={1.4} />
              </div>

              <h1 className="mt-8 text-2xl font-extrabold tracking-tight text-sky-50 sm:text-3xl">
                Check your inbox
              </h1>
              <div className="mx-auto mt-5 h-1 w-12 rounded-full bg-gradient-to-r from-primary to-cyan-400 shadow-[0_0_20px_hsl(215_90%_55%/0.4)]" />
              <p className="mt-5 text-sm leading-relaxed text-muted-foreground sm:text-base">
                We sent a sign-in link. Open it on this device to finish logging in—no password required.
              </p>
              <p className="mt-4 rounded-xl border border-white/[0.07] bg-black/30 px-4 py-3 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Spam or “Promotions” folder? If nothing arrives after a minute, try signing in again from the login
                page.
              </p>
              <Button className="mt-8 w-full rounded-full" variant="outline" size="lg" asChild>
                <Link href="/login">Back to log in</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
