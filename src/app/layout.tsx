import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { SessionProvider } from "next-auth/react";
import { Navbar } from "@/components/navbar";
import { AmbientBackground } from "@/components/ambient-background";
import { LocaleProvider } from "@/components/locale-provider";
import { ZenAmbientProvider } from "@/components/zen-ambient-audio";
import { AppFooter } from "@/components/layout/app-footer";
import { getAuthSession } from "@/server/auth";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "CrossLib", template: "%s | CrossLib" },
  description: "All your game libraries in one place — Steam, Epic, Xbox, GOG, PlayStation and more.",
  keywords: ["game library", "steam", "epic games", "xbox", "gog", "playstation"],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getAuthSession();

  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={inter.className}>
        <SessionProvider session={session} refetchOnWindowFocus={false}>
          <LocaleProvider>
            <Providers>
              <ZenAmbientProvider>
                <div className="flex min-h-screen flex-col">
                  <Navbar />
                  <main className="relative z-0 flex-1">
                    <AmbientBackground />
                    {children}
                  </main>
                  <AppFooter />
                </div>
              </ZenAmbientProvider>
            </Providers>
          </LocaleProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
