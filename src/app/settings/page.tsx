import { redirect } from "next/navigation";
import { getAuthSession } from "@/server/auth";
import { db } from "@/server/db";
import { SettingsClient, type SettingsData } from "@/components/settings/settings-client";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await getAuthSession();
  if (!session?.user?.id) redirect("/login?callbackUrl=/settings");

  const uid = session.user.id;
  const [prefs, user] = await Promise.all([
    db.userPreferences.findUnique({ where: { userId: uid } }),
    db.user.findUnique({
      where: { id: uid },
      select: { name: true, email: true, image: true, createdAt: true },
    }),
  ]);

  if (!user) redirect("/login?callbackUrl=/settings");

  const initialData: SettingsData = {
    user: {
      name: user.name,
      email: user.email,
      image: user.image,
      createdAt: user.createdAt.toISOString(),
    },
    prefs: prefs
      ? {
          pickerIncludeNeverPlayed: prefs.pickerIncludeNeverPlayed,
          starfieldVariant: prefs.starfieldVariant,
        }
      : null,
  };

  return <SettingsClient initialData={initialData} />;
}
