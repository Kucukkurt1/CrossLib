"use client";

import Link from "next/link";
import { useLocale } from "@/components/locale-provider";
import { connectReturnLabels } from "@/lib/locale-ui";

export function ConnectReturnBanner({ returnTo }: { returnTo: string }) {
  const { locale } = useLocale();
  const L = connectReturnLabels[locale];
  const label =
    returnTo === "/recommend"
      ? L["/recommend"]
      : returnTo === "/library"
        ? L["/library"]
        : returnTo === "/stats"
          ? L["/stats"]
          : returnTo === "/dashboard"
            ? L["/dashboard"]
            : returnTo;

  return (
    <div className="mb-6 rounded-2xl border border-sky-500/30 bg-sky-500/[0.08] px-4 py-4 text-sm text-sky-100/95 shadow-sm backdrop-blur-sm sm:px-5">
      <p>
        {L.lead}{" "}
        <Link href={returnTo} className="font-semibold text-sky-200 underline-offset-4 hover:underline">
          {label}
        </Link>
        {L.tail}
      </p>
    </div>
  );
}
