-- AlterTable
ALTER TABLE "UserPreferences" ADD COLUMN IF NOT EXISTS "locale" TEXT NOT NULL DEFAULT 'en';
