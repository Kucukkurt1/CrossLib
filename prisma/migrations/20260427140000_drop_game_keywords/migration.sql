-- Revert FMV experiment: remove keywords column if it was added (no-op otherwise).
ALTER TABLE "Game" DROP COLUMN IF EXISTS "keywords";
