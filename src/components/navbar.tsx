"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { Library, BarChart3, Shuffle, Settings, Gamepad2, Menu, X, User, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { ZenAmbientNavbarButton } from "@/components/zen-ambient-audio";
import { useState } from "react";

import { useLocale } from "@/components/locale-provider";
import { navLabels } from "@/lib/i18n";

const navLinks = [
  { href: "/dashboard", labelKey: "dashboard" as const, icon: Gamepad2 },
  { href: "/library", labelKey: "library" as const, icon: Library },
  { href: "/recommend", labelKey: "picker" as const, icon: Shuffle },
  { href: "/stats", labelKey: "stats" as const, icon: BarChart3 },
  { href: "/settings", labelKey: "settings" as const, icon: Settings },
];

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: session, status } = useSession();
  const { locale } = useLocale();
  const L = navLabels[locale];

  const callbackTarget =
    pathname &&
    pathname !== "/" &&
    !pathname.startsWith("/login") &&
    !pathname.startsWith("/sign-in")
      ? pathname
      : "/dashboard";
  const loginHref = `/login?callbackUrl=${encodeURIComponent(callbackTarget)}`;
  const signUpHref = `/sign-in?callbackUrl=${encodeURIComponent(callbackTarget)}`;

  const onLoginSection = pathname.startsWith("/login");
  const onSignUpSection = pathname.startsWith("/sign-in");

  const authLinkMuted = cn(
    "text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground/90",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
  );
  const authLinkAccent = cn(
    "text-sky-300 transition-colors hover:bg-sky-500/15 hover:text-sky-200",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
  );

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b border-white/[0.08]",
        "bg-black/35 backdrop-blur-2xl backdrop-saturate-100",
        "supports-[backdrop-filter]:bg-black/22",
        "shadow-[0_1px_0_0_rgba(255,255,255,0.06),inset_0_1px_0_0_rgba(255,255,255,0.04)]"
      )}
    >
      <nav className="container flex h-14 sm:h-16 items-center justify-between">
        {/* Logo */}
        <Link
          href="/"
          className="group relative z-10 flex items-center gap-2 text-lg font-bold"
        >
          <Gamepad2 className="h-6 w-6 shrink-0 text-sky-400 transition-colors group-hover:text-sky-300 [filter:drop-shadow(0_0_8px_hsl(199_90%_48%/0.45))]" />
          <span className="hidden font-bold tracking-tight text-sky-50 sm:inline [text-shadow:0_1px_2px_rgba(0,0,0,0.85),0_0_24px_hsl(199_90%_45%/0.25)]">
            CrossLib
          </span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-0.5 rounded-2xl border border-white/[0.07] bg-black/25 p-1 backdrop-blur-sm">
          {status === "authenticated" &&
            navLinks.map(({ href, labelKey, icon: Icon }) => {
              const isActive = pathname.startsWith(href);
              return (
                <Link key={href} href={href}>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "gap-2 rounded-xl px-3 transition-all",
                      isActive
                        ? "border border-white/12 bg-white/[0.08] text-foreground shadow-[0_0_0_1px_rgba(255,255,255,0.04)]"
                        : "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 opacity-80" />
                    {L[labelKey]}
                  </Button>
                </Link>
              );
            })}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <ZenAmbientNavbarButton />

          {status === "authenticated" ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "h-9 w-9 shrink-0 rounded-full border border-white/15 bg-white/[0.06] text-foreground",
                    "hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-primary/40"
                  )}
                  aria-label="Account menu"
                >
                  {session?.user?.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- OAuth avatars are external URLs
                    <img
                      src={session.user.image}
                      alt=""
                      className="h-full w-full rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <User className="h-[1.125rem] w-[1.125rem] text-sky-200/90" strokeWidth={2} />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <div className="max-w-[13rem] truncate px-2 py-1 text-xs text-muted-foreground">
                  {session?.user?.name ?? session?.user?.email ?? "Signed in"}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/settings" className="cursor-pointer">
                    <Settings className="opacity-80" />
                    {L.settings}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="cursor-pointer text-red-200/95 focus:bg-red-500/15 focus:text-red-100"
                  onSelect={(e) => {
                    e.preventDefault();
                    void signOut({ callbackUrl: "/" });
                  }}
                >
                  <LogOut className="opacity-80" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="hidden items-center sm:flex">
              <div className="flex items-center rounded-full border border-white/[0.07] bg-black/25 py-0.5 pl-0.5 pr-0.5 shadow-sm backdrop-blur-sm">
                <Link
                  href={loginHref}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-[13px] font-medium tracking-tight",
                    onLoginSection ? authLinkAccent : authLinkMuted
                  )}
                >
                  Log in
                </Link>
                <span
                  className={cn(
                    "mx-0.5 h-3.5 w-px shrink-0",
                    onLoginSection || onSignUpSection ? "bg-sky-400/25" : "bg-white/10"
                  )}
                  aria-hidden
                />
                <Link
                  href={signUpHref}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-[13px] font-medium tracking-tight",
                    onSignUpSection ? authLinkAccent : authLinkMuted
                  )}
                >
                  Sign up
                </Link>
              </div>
            </div>
          )}

          <Button
            variant="ghost"
            size="icon"
            className="md:hidden text-muted-foreground hover:bg-white/5"
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </nav>

      {/* Mobile nav */}
      {mobileOpen && status === "authenticated" && (
        <div className="flex flex-col gap-0.5 border-t border-white/[0.08] bg-black/50 px-3 pb-4 pt-2 backdrop-blur-2xl md:hidden">
          {navLinks.map(({ href, labelKey, icon: Icon }) => (
            <Link key={href} href={href} onClick={() => setMobileOpen(false)}>
              <Button
                variant="ghost"
                className={cn(
                  "w-full justify-start gap-2 rounded-xl",
                  pathname.startsWith(href)
                    ? "border border-white/12 bg-white/[0.08] text-foreground"
                    : "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
                {L[labelKey]}
              </Button>
            </Link>
          ))}
          <div className="mt-2 border-t border-white/[0.08] pt-3">
            <Link href="/settings" onClick={() => setMobileOpen(false)}>
              <Button variant="ghost" className="mb-1 w-full justify-start gap-2 rounded-xl text-muted-foreground hover:bg-white/[0.06] hover:text-foreground">
                <User className="h-4 w-4" />
                {L.profileSettings}
              </Button>
            </Link>
            <Button
              type="button"
              variant="outline"
              className="w-full justify-center border-white/15 text-sm"
              onClick={() => {
                setMobileOpen(false);
                void signOut({ callbackUrl: "/" });
              }}
            >
              Sign out
            </Button>
          </div>
        </div>
      )}
      {mobileOpen && status !== "authenticated" && (
        <div className="border-t border-white/[0.08] bg-black/50 px-3 pb-4 pt-2 backdrop-blur-2xl md:hidden">
          <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-black/30">
            <Link
              href={loginHref}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "block px-4 py-3.5 text-center text-sm font-medium transition-colors",
                onLoginSection
                  ? "text-sky-300 hover:bg-sky-500/10 hover:text-sky-200"
                  : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground/90"
              )}
            >
              Log in
            </Link>
            <div
              className={cn("h-px", onLoginSection || onSignUpSection ? "bg-sky-400/15" : "bg-white/[0.06]")}
              role="separator"
            />
            <Link
              href={signUpHref}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "block px-4 py-3.5 text-center text-sm font-medium transition-colors",
                onSignUpSection
                  ? "text-sky-300 hover:bg-sky-500/10 hover:text-sky-200"
                  : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground/90"
              )}
            >
              Sign up
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
