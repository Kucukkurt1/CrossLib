import type { PlatformAccount } from "@prisma/client";

/** Thrown when a PlatformAccount is used outside the authenticated user's scope (respond with 403). */
export class PlatformAccountScopeError extends Error {
  constructor(message = "Platform account scope violation") {
    super(message);
    this.name = "PlatformAccountScopeError";
  }
}

/** Ensures platform rows used for connect/sync are tied to session.user.id. */
export function assertPlatformAccountOwnedByUser(
  account: Pick<PlatformAccount, "id" | "userId">,
  sessionUserId: string | null | undefined
): void {
  if (!sessionUserId?.trim()) {
    throw new PlatformAccountScopeError("Missing authenticated user id");
  }
  if (account.userId !== sessionUserId) {
    throw new PlatformAccountScopeError("Platform account does not belong to the current user.");
  }
}

export function assertPlatformAccountHasValidUserId(
  account: Pick<PlatformAccount, "id" | "userId">
): void {
  if (!account.userId?.trim()) {
    throw new Error("Platform account is missing userId (data integrity).");
  }
}
