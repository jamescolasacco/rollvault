-- Existing profiles keep their current order until the owner chooses a date sort.
BEGIN IMMEDIATE;
ALTER TABLE "User" ADD COLUMN "profileRollOrder" TEXT NOT NULL DEFAULT 'created';
COMMIT;
