import { StatsClient } from "@/components/stats/stats-client";
import { PageHeader } from "@/components/layout/page-header";
import { getAuthSession } from "@/server/auth";
import { redirect } from "next/navigation";
import { countScopedPlatformAccountsForUser } from "@/lib/user-platform-scope";

export const metadata = { title: "Statistics" };

export default async function StatsPage() {
  const session = await getAuthSession();
  if (!session?.user?.id) redirect("/login?callbackUrl=/stats");
  const platformCount = await countScopedPlatformAccountsForUser(session.user.id);

  return (
    <div className="container space-y-8 py-10">
      <PageHeader title="Statistics" />
      <StatsClient showConnectBanner={platformCount === 0} />
    </div>
  );
}
