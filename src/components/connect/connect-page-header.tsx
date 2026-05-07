"use client";

import { PageHeader } from "@/components/layout/page-header";
import { useLocale } from "@/components/locale-provider";
import { connectPageCopy } from "@/lib/locale-ui";

export function ConnectPageHeaderBlock({ className }: { className?: string }) {
  const { locale } = useLocale();
  const c = connectPageCopy[locale];

  return <PageHeader className={className} title={c.title} description={c.description} />;
}
