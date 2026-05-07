"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useSession } from "next-auth/react";
import type { Locale } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n";

const STORAGE_KEY = "crosslib-locale";

type Ctx = {
  locale: Locale;
  setLocale: (l: Locale) => void;
};

const LocaleContext = createContext<Ctx | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const [locale, setLocaleState] = useState<Locale>("en");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY);
      if (s && isLocale(s)) setLocaleState(s);
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (status !== "authenticated" || !hydrated) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/settings");
        if (!res.ok) return;
        const data = (await res.json()) as { prefs?: { locale?: string } | null };
        const l = data.prefs?.locale;
        if (!cancelled && l && isLocale(l)) {
          setLocaleState(l);
          localStorage.setItem(STORAGE_KEY, l);
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, hydrated]);

  const setLocale = useCallback(
    async (l: Locale) => {
      setLocaleState(l);
      try {
        localStorage.setItem(STORAGE_KEY, l);
      } catch {
        /* ignore */
      }
      window.dispatchEvent(new CustomEvent("crosslib-locale", { detail: l }));
      if (status === "authenticated") {
        try {
          await fetch("/api/settings", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ locale: l }),
          });
        } catch {
          /* ignore */
        }
      }
    },
    [status]
  );

  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale === "tr" ? "tr" : "en";
    }
  }, [locale]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const x = useContext(LocaleContext);
  if (!x) throw new Error("useLocale must be used within LocaleProvider");
  return x;
}
