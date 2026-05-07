import type { User } from "@prisma/client";
import { db } from "@/server/db";

export type CredentialWithUser = {
  passwordHash: string;
  user: User;
};

/**
 * Isolated Prisma delegate access for credentials.
 * Some editors cache an older @prisma/client before `CredentialIdentity` existed; this indirection
 * keeps auth code typed without relying on `db.credentialIdentity` on PrismaClient in the IDE.
 */
const credentialDelegate = db as unknown as {
  credentialIdentity: {
    findUnique(args: {
      where: { emailNorm: string } | { usernameNorm: string };
      include: { user: true };
    }): Promise<CredentialWithUser | null>;
  };
};

export async function findCredentialWithUser(
  where: { emailNorm: string } | { usernameNorm: string }
): Promise<CredentialWithUser | null> {
  return credentialDelegate.credentialIdentity.findUnique({
    where,
    include: { user: true },
  });
}
