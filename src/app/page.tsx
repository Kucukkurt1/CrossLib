import { getAuthSession } from "@/server/auth";
import { LandingHome } from "@/components/landing/landing-home";
import { landingCopy } from "@/lib/locale-ui";

export const metadata = {
  title: landingCopy.en.metaTitle,
  description: landingCopy.en.metaDesc,
};

export default async function HomePage() {
  const session = await getAuthSession();
  const signedIn = Boolean(session?.user?.id);

  return <LandingHome signedIn={signedIn} />;
}
