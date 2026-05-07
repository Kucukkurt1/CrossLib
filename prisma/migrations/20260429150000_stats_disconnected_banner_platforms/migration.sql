-- AlterTable
ALTER TABLE "UserPreferences" ADD COLUMN IF NOT EXISTS "statsDisconnectedBannerPlatforms" TEXT[] NOT NULL DEFAULT '{}';
