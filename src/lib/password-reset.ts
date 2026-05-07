/** Prefix for `VerificationToken.identifier` rows used by password reset (distinct from NextAuth magic-link emails). */
export const PASSWORD_RESET_IDENTIFIER_PREFIX = "password-reset:";

export function passwordResetIdentifier(emailNorm: string): string {
  return `${PASSWORD_RESET_IDENTIFIER_PREFIX}${emailNorm}`;
}

export function parseEmailNormFromPasswordResetIdentifier(identifier: string): string | null {
  if (!identifier.startsWith(PASSWORD_RESET_IDENTIFIER_PREFIX)) return null;
  return identifier.slice(PASSWORD_RESET_IDENTIFIER_PREFIX.length);
}

/** Password-reset links expire after this many milliseconds (default 1 hour). */
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
