-- AlterTable
ALTER TABLE "Game" ADD COLUMN "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[];
