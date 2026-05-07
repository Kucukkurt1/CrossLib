import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getAuthSession } from "@/server/auth";
import { MarketingBackdrop } from "@/components/auth/marketing-backdrop";
import { RegisterForm } from "@/components/auth/register-form";
import { PLATFORM_BRANDS } from "@/lib/platform-brand-styles";
import {
  ArrowLeft,
  CheckCircle2,
  Gamepad2,
  KeyRound,
  Library,
  Link2,
  Shield,
  Sparkles,
  UserPlus,
} from "lucide-react";

export const metadata = { title: "Create account" };

function safeCallbackUrl(raw: string | undefined | string[]): string {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v || typeof v !== "string") return "/dashboard";
  if (!v.startsWith("/") || v.startsWith("//")) return "/dashboard";
  return v;
}

const highlights = [
  {
    icon: UserPlus,
    text: "Choose a unique username, a verified email, and a strong password—bcrypt hash in Supabase (via Prisma).",
  },
  {
    icon: Library,
    text: "After registration you land in the app; connect Steam, Epic, console accounts anytime from Connect.",
  },
  {
    icon: KeyRound,
    text: "Prefer Google? You can still use Google on the log-in page for the same unified library experience.",
  },
];

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const session = await getAuthSession();
  const sp = await searchParams;
  const callbackUrl = safeCallbackUrl(sp.callbackUrl);

  if (session?.user?.id) {
    redirect(callbackUrl);
  }

  const marqueeItems = [...PLATFORM_BRANDS, ...PLATFORM_BRANDS, ...PLATFORM_BRANDS, ...PLATFORM_BRANDS];
  const loginQs = new URLSearchParams({ callbackUrl }).toString();

  return (
    <div className="relative min-h-[calc(100vh-8rem)] overflow-hidden pb-16 pt-8 sm:min-h-[calc(100vh-9rem)] sm:pb-24 sm:pt-12">
      <MarketingBackdrop wordMark="Join" />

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

        <div className="mt-10 grid items-start gap-12 lg:mt-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-16 xl:gap-20">
          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-gradient-to-r from-primary/12 to-transparent px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-sky-200/90 sm:text-xs">
              <Sparkles className="h-3.5 w-3.5 text-sky-400" />
              New to CrossLib
            </div>

            <h1 className="mt-6 max-w-xl text-[2rem] font-extrabold leading-[1.06] tracking-tight text-sky-50 sm:text-4xl sm:leading-[1.05] md:text-5xl md:leading-[1.02]">
              Create your
              <span className="mt-1 block bg-gradient-to-br from-white via-sky-100 to-sky-400/90 bg-clip-text text-transparent">
                CrossLib account
              </span>
              <span className="mt-2 block text-xl font-bold text-muted-foreground sm:text-2xl md:text-3xl">
                Username &amp; password — email required for recovery.
              </span>
            </h1>

            <div className="mt-6 h-1 w-14 rounded-full bg-gradient-to-r from-primary to-cyan-400 shadow-[0_0_24px_hsl(215_90%_55%/0.45)]" />

            <p className="mt-6 max-w-lg text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              This page is only for <span className="text-sky-100/95">sign-up</span>. Already have an account?{" "}
              <Link href={`/login?${loginQs}`} className="font-semibold text-primary underline-offset-4 hover:underline">
                Log in here
              </Link>
              .
            </p>

            <ul className="mt-8 space-y-4">
              {highlights.map(({ icon: Icon, text }) => (
                <li key={text} className="flex gap-3 text-sm leading-relaxed text-muted-foreground sm:text-[0.9375rem]">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-black/30 text-primary">
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>

            <div className="mt-10 flex flex-wrap gap-2">
              {["bcrypt password hash", "Unique username & email", "Same DB as your library"].map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-black/30 px-3 py-1.5 text-xs font-medium text-sky-100/85 backdrop-blur-sm"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  {t}
                </span>
              ))}
            </div>

            <section
              className="relative mt-12 overflow-hidden rounded-2xl border border-white/[0.08] bg-black/25 py-3 backdrop-blur-md sm:mt-14"
              aria-label="Stores on this app"
            >
              <p className="mb-2 text-center text-[10px] font-bold uppercase tracking-[0.28em] text-muted-foreground">
                <span className="bg-gradient-to-r from-[#66c0f4] via-[#c084fc] to-[#ff9900] bg-clip-text text-transparent">
                  Connect after you sign up
                </span>
              </p>
              <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)] [-webkit-mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
                <div className="landing-marquee-track items-center gap-x-4 sm:gap-x-6">
                  {marqueeItems.map((p, i) => (
                    <span
                      key={`${p.id}-${i}`}
                      className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-bold tracking-tight ring-1 ring-black/25 sm:px-4 sm:py-2 sm:text-xs ${p.pillClass}`}
                    >
                      {p.label}
                    </span>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <div className="relative lg:sticky lg:top-24">
            <div className="pointer-events-none absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-violet-500/12 via-transparent to-cyan-500/10 blur-3xl lg:-inset-10" aria-hidden />

            <div className="relative rounded-[1.75rem] border border-white/[0.12] bg-gradient-to-b from-card/90 via-card/70 to-card/50 p-[1px] shadow-[0_32px_90px_-32px_rgba(0,0,0,0.85)] backdrop-blur-xl">
              <div className="rounded-[1.65rem] border border-white/[0.08] bg-black/45 px-6 py-8 sm:px-8 sm:py-10">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight text-sky-50 sm:text-2xl">Sign up</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Username, email, and password. You’ll be signed in right after we create your profile.
                </p>
                  </div>
                  <div className="flex shrink-0 rounded-xl border border-violet-400/30 bg-violet-500/10 p-2.5 text-violet-300">
                    <Shield className="h-6 w-6" strokeWidth={1.5} />
                  </div>
                </div>

                <div className="mt-6 h-px w-full bg-gradient-to-r from-transparent via-white/15 to-transparent" />

                <div className="mt-8">
                  <Suspense
                    fallback={
                      <div className="flex h-12 items-center justify-center rounded-full border border-dashed border-white/15 bg-black/25 text-sm text-muted-foreground">
                        Loading form…
                      </div>
                    }
                  >
                    <RegisterForm defaultCallback={callbackUrl} />
                  </Suspense>
                </div>

                <p className="mt-6 text-center text-[11px] leading-relaxed text-muted-foreground/90">
                  Prefer Google only? Use the <Link href={`/login?${loginQs}`} className="text-sky-300/90 underline-offset-2 hover:underline">log-in page</Link> — that
                  creates a separate Google-based CrossLib user from this username/password flow.
                </p>
              </div>
            </div>

            <p className="mt-5 text-center text-sm text-muted-foreground lg:text-left">
              <Link2 className="mr-1 inline-block h-3.5 w-3.5 text-primary align-text-bottom" />
              Returning user?{" "}
              <Link href={`/login?${loginQs}`} className="font-semibold text-sky-200 hover:underline">
                Log in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
