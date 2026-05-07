-- Normalize existing emails (Postgres unique is case-sensitive).
UPDATE "User" SET email = LOWER(TRIM(email)) WHERE email IS NOT NULL;

-- Backfill missing emails before NOT NULL (credential users without email).
UPDATE "User" SET email = CONCAT('legacy-', id, '@internal.crosslib.app') WHERE email IS NULL;

ALTER TABLE "User" ALTER COLUMN "email" SET NOT NULL;

-- CredentialIdentity: email mirror for lookups / integrity with User.email (always lowercase).
ALTER TABLE "CredentialIdentity" ADD COLUMN "emailNorm" TEXT;

UPDATE "CredentialIdentity" AS ci
SET "emailNorm" = LOWER(TRIM(u.email))
FROM "User" AS u
WHERE ci."userId" = u.id;

ALTER TABLE "CredentialIdentity" ALTER COLUMN "emailNorm" SET NOT NULL;

CREATE UNIQUE INDEX "CredentialIdentity_emailNorm_key" ON "CredentialIdentity"("emailNorm");
