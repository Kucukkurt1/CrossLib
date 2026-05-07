-- AlterTable
ALTER TABLE "UserPreferences" ADD COLUMN IF NOT EXISTS "pickerIncludeNeverPlayed" BOOLEAN NOT NULL DEFAULT true;
