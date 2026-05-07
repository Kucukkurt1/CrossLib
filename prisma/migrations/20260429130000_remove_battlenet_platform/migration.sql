-- Reassign Battle.net rows to OTHER (Battle.net platform removed from app).
UPDATE "LibraryEntry" SET platform = 'OTHER' WHERE platform::text = 'BATTLENET';
UPDATE "PlatformAccount" SET platform = 'OTHER' WHERE platform::text = 'BATTLENET';
UPDATE "Achievement" SET platform = 'OTHER' WHERE platform::text = 'BATTLENET';

-- Note: Supabase Postgres does not support ALTER TYPE ... DROP VALUE ("not implemented").
-- The unused `BATTLENET` label may remain on the "Platform" enum in the DB; Prisma schema no longer
-- exposes it — runtime only uses enum values from schema.prisma.
