-- AlterTable
ALTER TABLE "UserPreferences" ADD COLUMN IF NOT EXISTS "statsPlaytimePlatforms" TEXT[] NOT NULL DEFAULT '{}';
