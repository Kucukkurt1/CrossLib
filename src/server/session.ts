import { getAuthSession } from "@/server/auth";

/** Resolved signed-in user id, or null when there is no session. */
export async function getAuthUserId(): Promise<string | null> {
  const session = await getAuthSession();
  return session?.user?.id ?? null;
}
